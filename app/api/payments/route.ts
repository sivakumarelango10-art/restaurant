import { NextResponse, NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/auth';
import { PaymentCreateSchema } from '@/lib/validations';

export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthenticatedUser(req);
    if (!auth) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const method = searchParams.get('method');
    const status = searchParams.get('status');
    const search = searchParams.get('search');
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '50', 10);
    const skip = (page - 1) * limit;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = {};
    if (method && method !== 'ALL') {
      where.method = method;
    }
    if (status && status !== 'ALL') {
      where.status = status;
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
        { paymentNumber: { contains: search } },
        { transactionRef: { contains: search } },
        { order: { orderNumber: { contains: search } } },
        { order: { customer: { name: { contains: search } } } },
      ];
    }

    const [total, payments] = await Promise.all([
      prisma.payment.count({ where }),
      prisma.payment.findMany({
        where,
        include: {
          order: {
            include: {
              customer: { select: { id: true, name: true, phone: true } },
              table: { select: { id: true, tableNumber: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
    ]);

    return NextResponse.json({
      success: true,
      payments,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Payments GET error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch payments' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthenticatedUser(req);
    if (!auth) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const validated = PaymentCreateSchema.safeParse(body);
    if (!validated.success) {
      return NextResponse.json(
        { success: false, error: validated.error.errors[0].message },
        { status: 400 }
      );
    }

    const { orderId, amount, method, status, transactionRef, notes } = validated.data;

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        payments: true,
        table: true,
      },
    });

    if (!order) {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    }

    if (order.status === 'CANCELLED') {
      return NextResponse.json(
        { success: false, error: 'Cannot record payment for a cancelled order' },
        { status: 400 }
      );
    }

    // Check existing paid amount
    const alreadyPaid = order.payments
      .filter((p) => p.status === 'PAID')
      .reduce((sum, p) => sum + p.amount, 0);

    const balanceDue = Math.max(0, Math.round((order.totalAmount - alreadyPaid + Number.EPSILON) * 100) / 100);

    if (balanceDue <= 0 && status === 'PAID') {
      return NextResponse.json(
        { success: false, error: 'This order is already fully paid' },
        { status: 400 }
      );
    }

    // Generate readable payment number e.g. PAY-1002
    const paymentCount = await prisma.payment.count();
    const paymentNumber = `PAY-${1001 + paymentCount}`;

    // Record payment in transaction and update order/table status if appropriate
    const payment = await prisma.$transaction(async (tx) => {
      const createdPayment = await tx.payment.create({
        data: {
          paymentNumber,
          orderId,
          amount,
          method,
          status,
          transactionRef: transactionRef?.trim() || null,
          notes: notes?.trim() || null,
        },
      });

      if (status === 'PAID') {
        const newTotalPaid = Math.round((alreadyPaid + amount + Number.EPSILON) * 100) / 100;
        // If order total reached or exceeded, mark order completed and free table if no other orders
        if (newTotalPaid >= order.totalAmount) {
          await tx.order.update({
            where: { id: order.id },
            data: { status: 'COMPLETED' },
          });

          if (order.tableId) {
            const otherActive = await tx.order.count({
              where: {
                tableId: order.tableId,
                id: { not: order.id },
                status: { in: ['PENDING', 'PREPARING', 'SERVED'] },
              },
            });

            if (otherActive === 0) {
              await tx.diningTable.update({
                where: { id: order.tableId },
                data: { status: 'AVAILABLE' },
              });
            }
          }
        }
      }

      return createdPayment;
    });

    return NextResponse.json({
      success: true,
      message: `Payment ${paymentNumber} recorded successfully`,
      payment,
    });
  } catch (error) {
    console.error('Payment creation error:', error);
    return NextResponse.json({ success: false, error: 'Failed to record payment' }, { status: 500 });
  }
}
