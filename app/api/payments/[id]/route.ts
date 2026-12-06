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

    const [payment, settings] = await Promise.all([
      prisma.payment.findUnique({
        where: { id: params.id },
        include: {
          order: {
            include: {
              customer: true,
              table: true,
              orderItems: true,
              user: { select: { name: true } },
            },
          },
        },
      }),
      prisma.restaurantSetting.findFirst(),
    ]);

    if (!payment) {
      return NextResponse.json({ success: false, error: 'Payment not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      receipt: {
        payment,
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
      },
    });
  } catch (error) {
    console.error('Payment GET error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch payment' }, { status: 500 });
  }
}
