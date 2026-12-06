import { NextResponse, NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/auth';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(req: NextRequest, context: RouteContext) {
  const params = await context.params;
  try {
    const auth = await getAuthenticatedUser(req);
    if (!auth) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const order = await prisma.order.findUnique({
      where: { id: params.id },
      include: { payments: true },
    });

    if (!order) {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    }

    if (order.status === 'CANCELLED') {
      return NextResponse.json({ success: false, error: 'Order is already cancelled' }, { status: 400 });
    }

    // Check if order has successful payments
    const paidPayments = order.payments.filter((p) => p.status === 'PAID');
    if (paidPayments.length > 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'Cannot cancel order with processed payments. Please refund or void payments first.',
        },
        { status: 400 }
      );
    }

    const cancelledOrder = await prisma.$transaction(async (tx) => {
      const updated = await tx.order.update({
        where: { id: params.id },
        data: { status: 'CANCELLED' },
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

      return updated;
    });

    return NextResponse.json({
      success: true,
      message: `Order ${order.orderNumber} cancelled successfully`,
      order: cancelledOrder,
    });
  } catch (error) {
    console.error('Order cancel error:', error);
    return NextResponse.json({ success: false, error: 'Failed to cancel order' }, { status: 500 });
  }
}
