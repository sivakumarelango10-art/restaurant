import { NextResponse, NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/auth';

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

    const [order, settings] = await Promise.all([
      prisma.order.findUnique({
        where: { id: params.id },
        include: {
          customer: true,
          table: true,
          user: { select: { id: true, name: true } },
          orderItems: {
            include: {
              menuItem: true,
            },
          },
          payments: {
            orderBy: { createdAt: 'desc' },
          },
        },
      }),
      prisma.restaurantSetting.findFirst(),
    ]);

    if (!order) {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    }

    const totalPaid = order.payments
      .filter((p) => p.status === 'PAID')
      .reduce((sum, p) => sum + p.amount, 0);

    const balanceDue = Math.max(0, Math.round((order.totalAmount - totalPaid + Number.EPSILON) * 100) / 100);
    const paymentStatus = balanceDue === 0 ? 'PAID' : totalPaid > 0 ? 'PARTIAL' : 'UNPAID';

    return NextResponse.json({
      success: true,
      bill: {
        billNumber: `BILL-${order.orderNumber.replace('ORD-', '')}`,
        order,
        settings: settings || {
          name: 'The Grand Bistro',
          tagline: 'Modern Dining & Lounge',
          address: '42 Gourmet Boulevard, Downtown District',
          phone: '+91 98765 43210',
          email: 'hello@grandbistro.com',
          currency: '₹',
          taxRate: 5.0,
          receiptFooter: 'Thank you for dining with us! Please come again.',
          timeZone: 'Asia/Kolkata',
        },
        financials: {
          subtotal: order.subtotal,
          taxRate: order.taxRate,
          taxAmount: order.taxAmount,
          totalAmount: order.totalAmount,
          totalPaid: Math.round((totalPaid + Number.EPSILON) * 100) / 100,
          balanceDue,
          paymentStatus,
        },
      },
    });
  } catch (error) {
    console.error('Bill GET error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch bill' }, { status: 500 });
  }
}
