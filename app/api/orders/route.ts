import { NextResponse, NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/auth';
import { OrderCreateSchema } from '@/lib/validations';
import { calculateOrderTotals } from '@/lib/utils';

export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthenticatedUser(req);
    if (!auth) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');
    const search = searchParams.get('search');
    const tableId = searchParams.get('tableId');
    const customerId = searchParams.get('customerId');
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '50', 10);
    const skip = (page - 1) * limit;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = {};

    if (status && status !== 'ALL') {
      where.status = status;
    }
    if (tableId && tableId !== 'ALL') {
      where.tableId = tableId;
    }
    if (customerId && customerId !== 'ALL') {
      where.customerId = customerId;
    }
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) {
        where.createdAt.gte = new Date(startDate);
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        where.createdAt.lte = end;
      }
    }
    if (search) {
      where.OR = [
        { orderNumber: { contains: search } },
        { customer: { name: { contains: search } } },
        { table: { tableNumber: { contains: search } } },
      ];
    }

    const [total, orders] = await Promise.all([
      prisma.order.count({ where }),
      prisma.order.findMany({
        where,
        include: {
          customer: { select: { id: true, name: true, phone: true } },
          table: { select: { id: true, tableNumber: true } },
          user: { select: { id: true, name: true } },
          orderItems: true,
          payments: true,
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
    ]);

    return NextResponse.json({
      success: true,
      orders,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Orders GET error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch orders' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthenticatedUser(req);
    if (!auth) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const validated = OrderCreateSchema.safeParse(body);
    if (!validated.success) {
      return NextResponse.json(
        { success: false, error: validated.error.issues[0].message },
        { status: 400 }
      );
    }

    const { tableId, customerId, notes, items } = validated.data;

    // Check table if specified
    if (tableId) {
      const table = await prisma.diningTable.findUnique({ where: { id: tableId } });
      if (!table) {
        return NextResponse.json({ success: false, error: 'Selected table not found' }, { status: 404 });
      }

      // Check if table currently has an active order
      const activeOrder = await prisma.order.findFirst({
        where: {
          tableId,
          status: { in: ['PENDING', 'PREPARING', 'SERVED'] },
        },
      });

      if (activeOrder) {
        return NextResponse.json(
          {
            success: false,
            error: `Table ${table.tableNumber} is currently occupied by active order ${activeOrder.orderNumber}.`,
          },
          { status: 409 }
        );
      }
    }

    // Check customer if specified
    if (customerId) {
      const customer = await prisma.customer.findUnique({ where: { id: customerId } });
      if (!customer) {
        return NextResponse.json({ success: false, error: 'Selected customer not found' }, { status: 404 });
      }
    }

    // Fetch menu items from database to get authentic prices and ensure availability
    const menuItemIds = items.map((i) => i.menuItemId);
    const dbMenuItems = await prisma.menuItem.findMany({
      where: { id: { in: menuItemIds } },
    });

    const menuItemMap = new Map(dbMenuItems.map((item) => [item.id, item]));

    for (const item of items) {
      const dbItem = menuItemMap.get(item.menuItemId);
      if (!dbItem) {
        return NextResponse.json(
          { success: false, error: `Menu item not found (ID: ${item.menuItemId})` },
          { status: 400 }
        );
      }
      if (!dbItem.isAvailable) {
        return NextResponse.json(
          { success: false, error: `Menu item "${dbItem.name}" is currently unavailable.` },
          { status: 400 }
        );
      }
    }

    // Fetch tax rate from settings
    const settings = await prisma.restaurantSetting.findFirst();
    const taxRate = settings ? settings.taxRate : 5.0;

    // Construct item snapshots
    const orderItemsToCreate = items.map((item) => {
      const dbItem = menuItemMap.get(item.menuItemId)!;
      const unitPrice = dbItem.price;
      const qty = item.quantity;
      const totalPrice = Math.round((unitPrice * qty + Number.EPSILON) * 100) / 100;

      return {
        menuItemId: dbItem.id,
        itemName: dbItem.name,
        quantity: qty,
        unitPrice,
        totalPrice,
        notes: item.notes?.trim() || null,
      };
    });

    const totals = calculateOrderTotals(
      orderItemsToCreate.map((i) => ({ quantity: i.quantity, unitPrice: i.unitPrice })),
      taxRate
    );

    // Generate readable orderNumber e.g. ORD-1003
    const orderCount = await prisma.order.count();
    const orderNumber = `ORD-${1001 + orderCount}`;

    // Transaction to create order, order items, and update table status to OCCUPIED
    const createdOrder = await prisma.$transaction(async (tx) => {
      const order = await tx.order.create({
        data: {
          orderNumber,
          tableId: tableId || null,
          customerId: customerId || null,
          userId: auth.id,
          status: 'PENDING',
          subtotal: totals.subtotal,
          taxRate: totals.taxRate,
          taxAmount: totals.taxAmount,
          totalAmount: totals.totalAmount,
          notes: notes?.trim() || null,
          orderItems: {
            create: orderItemsToCreate,
          },
        },
        include: {
          customer: true,
          table: true,
          orderItems: true,
        },
      });

      if (tableId) {
        await tx.diningTable.update({
          where: { id: tableId },
          data: { status: 'OCCUPIED' },
        });
      }

      return order;
    });

    return NextResponse.json({
      success: true,
      message: `Order ${orderNumber} created successfully`,
      order: createdOrder,
    });
  } catch (error) {
    console.error('Order creation error:', error);
    return NextResponse.json({ success: false, error: 'Failed to create order' }, { status: 500 });
  }
}
