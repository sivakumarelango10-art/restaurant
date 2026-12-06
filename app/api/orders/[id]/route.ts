import { NextResponse, NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/auth';
import { OrderStatusUpdateSchema } from '@/lib/validations';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(req: NextRequest, context: RouteContext) {
  const params = await context.params;
  try {
    const auth = await getAuthenticatedUser(req);
    if (!auth) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const order = await prisma.order.findUnique({
      where: { id: params.id },
      include: {
        customer: true,
        table: true,
        user: { select: { id: true, name: true, email: true, role: true } },
        orderItems: {
          include: {
            menuItem: true,
          },
        },
        payments: true,
      },
    });

    if (!order) {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, order });
  } catch (error) {
    console.error('Order GET error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch order' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, context: RouteContext) {
  const params = await context.params;
  try {
    const auth = await getAuthenticatedUser(req);
    if (!auth) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const validated = OrderStatusUpdateSchema.safeParse(body);
    if (!validated.success) {
      return NextResponse.json(
        { success: false, error: validated.error.issues[0].message },
        { status: 400 }
      );
    }

    const existingOrder = await prisma.order.findUnique({
      where: { id: params.id },
      include: { table: true },
    });

    if (!existingOrder) {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    }

    const newStatus = validated.data.status;

    // Validate status transitions
    if (existingOrder.status === 'CANCELLED') {
      return NextResponse.json(
        { success: false, error: 'Cannot change status of a cancelled order' },
        { status: 400 }
      );
    }

    // Atomic update
    const updatedOrder = await prisma.$transaction(async (tx) => {
      const order = await tx.order.update({
        where: { id: params.id },
        data: { status: newStatus },
        include: {
          customer: true,
          table: true,
          orderItems: true,
          payments: true,
        },
      });

      // If status changed to COMPLETED or CANCELLED and table is linked, check if table can be released
      if ((newStatus === 'COMPLETED' || newStatus === 'CANCELLED') && order.tableId) {
        const otherActiveOrders = await tx.order.count({
          where: {
            tableId: order.tableId,
            id: { not: order.id },
            status: { in: ['PENDING', 'PREPARING', 'SERVED'] },
          },
        });

        if (otherActiveOrders === 0) {
          await tx.diningTable.update({
            where: { id: order.tableId },
            data: { status: 'AVAILABLE' },
          });
        }
      }

      return order;
    });

    return NextResponse.json({
      success: true,
      message: `Order status updated to ${newStatus}`,
      order: updatedOrder,
    });
  } catch (error) {
    console.error('Order PUT error:', error);
    return NextResponse.json({ success: false, error: 'Failed to update order status' }, { status: 500 });
  }
}
