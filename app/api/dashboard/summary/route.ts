import { NextResponse, NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthenticatedUser(req);
    if (!auth) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const [
      allPaidPayments,
      todayPaidPayments,
      totalOrders,
      pendingOrders,
      preparingOrders,
      servedOrders,
      completedOrders,
      cancelledOrders,
      totalCustomers,
      availableTables,
      occupiedTables,
      reservedTables,
      recentOrders,
      settings,
    ] = await Promise.all([
      // Total Revenue from all confirmed payments
      prisma.payment.aggregate({
        _sum: { amount: true },
        where: { status: 'PAID' },
      }),
      // Today's Revenue
      prisma.payment.aggregate({
        _sum: { amount: true },
        where: {
          status: 'PAID',
          createdAt: { gte: todayStart },
        },
      }),
      // Order counts
      prisma.order.count(),
      prisma.order.count({ where: { status: 'PENDING' } }),
      prisma.order.count({ where: { status: 'PREPARING' } }),
      prisma.order.count({ where: { status: 'SERVED' } }),
      prisma.order.count({ where: { status: 'COMPLETED' } }),
      prisma.order.count({ where: { status: 'CANCELLED' } }),
      // Customers
      prisma.customer.count(),
      // Tables
      prisma.diningTable.count({ where: { status: 'AVAILABLE' } }),
      prisma.diningTable.count({ where: { status: 'OCCUPIED' } }),
      prisma.diningTable.count({ where: { status: 'RESERVED' } }),
      // Recent orders
      prisma.order.findMany({
        take: 7,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: { select: { name: true } },
          table: { select: { tableNumber: true } },
          orderItems: { select: { quantity: true } },
          payments: { select: { status: true } },
        },
      }),
      // Restaurant Settings
      prisma.restaurantSetting.findFirst(),
    ]);

    const totalRevenue = allPaidPayments._sum.amount || 0;
    const todayRevenue = todayPaidPayments._sum.amount || 0;

    return NextResponse.json({
      success: true,
      stats: {
        totalRevenue: Math.round((totalRevenue + Number.EPSILON) * 100) / 100,
        todayRevenue: Math.round((todayRevenue + Number.EPSILON) * 100) / 100,
        totalOrders,
        pendingOrders,
        preparingOrders,
        servedOrders,
        completedOrders,
        cancelledOrders,
        totalCustomers,
        availableTables,
        occupiedTables,
        reservedTables,
        currency: settings?.currency || '₹',
      },
      recentOrders: recentOrders.map((ord) => ({
        id: ord.id,
        orderNumber: ord.orderNumber,
        customerName: ord.customer?.name || 'Walk-in Guest',
        tableNumber: ord.table?.tableNumber || 'Takeaway',
        totalAmount: ord.totalAmount,
        status: ord.status,
        itemCount: ord.orderItems.reduce((acc, i) => acc + i.quantity, 0),
        isPaid: ord.payments.some((p) => p.status === 'PAID'),
        createdAt: ord.createdAt,
      })),
    });
  } catch (error) {
    console.error('Dashboard summary error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch dashboard summary' }, { status: 500 });
  }
}
