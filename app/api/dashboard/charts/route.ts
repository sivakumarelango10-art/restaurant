import { NextResponse, NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthenticatedUser(req);
    if (!auth) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const range = searchParams.get('range') || '7d'; // '7d', '30d'

    const daysCount = range === '30d' ? 30 : 7;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - (daysCount - 1));
    startDate.setHours(0, 0, 0, 0);

    // Fetch payments in this range
    const payments = await prisma.payment.findMany({
      where: {
        status: 'PAID',
        createdAt: { gte: startDate },
      },
      select: {
        amount: true,
        createdAt: true,
      },
    });

    // Bucket sales by date
    const salesMap: { [key: string]: number } = {};
    for (let i = 0; i < daysCount; i++) {
      const d = new Date(startDate);
      d.setDate(d.getDate() + i);
      const key = d.toISOString().split('T')[0];
      salesMap[key] = 0;
    }

    payments.forEach((p) => {
      const key = p.createdAt.toISOString().split('T')[0];
      if (salesMap[key] !== undefined) {
        salesMap[key] += p.amount;
      }
    });

    const salesChart = Object.keys(salesMap).map((dateStr) => {
      const d = new Date(dateStr);
      return {
        date: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        rawDate: dateStr,
        revenue: Math.round((salesMap[dateStr] + Number.EPSILON) * 100) / 100,
      };
    });

    // Order status counts
    const [pending, preparing, served, completed, cancelled] = await Promise.all([
      prisma.order.count({ where: { status: 'PENDING' } }),
      prisma.order.count({ where: { status: 'PREPARING' } }),
      prisma.order.count({ where: { status: 'SERVED' } }),
      prisma.order.count({ where: { status: 'COMPLETED' } }),
      prisma.order.count({ where: { status: 'CANCELLED' } }),
    ]);

    const orderStatusDistribution = [
      { name: 'Pending', value: pending, color: '#f59e0b' },
      { name: 'Preparing', value: preparing, color: '#3b82f6' },
      { name: 'Served', value: served, color: '#8b5cf6' },
      { name: 'Completed', value: completed, color: '#10b981' },
      { name: 'Cancelled', value: cancelled, color: '#ef4444' },
    ];

    // Table status counts
    const [availableTables, occupiedTables, reservedTables] = await Promise.all([
      prisma.diningTable.count({ where: { status: 'AVAILABLE' } }),
      prisma.diningTable.count({ where: { status: 'OCCUPIED' } }),
      prisma.diningTable.count({ where: { status: 'RESERVED' } }),
    ]);

    const tableStatusDistribution = [
      { name: 'Available', value: availableTables, color: '#10b981' },
      { name: 'Occupied', value: occupiedTables, color: '#f97316' },
      { name: 'Reserved', value: reservedTables, color: '#6366f1' },
    ];

    // Popular items
    const orderItems = await prisma.orderItem.findMany({
      where: {
        order: {
          status: { not: 'CANCELLED' },
        },
      },
      select: {
        itemName: true,
        quantity: true,
        totalPrice: true,
      },
    });

    const itemAggMap: { [key: string]: { quantity: number; revenue: number } } = {};
    orderItems.forEach((item) => {
      if (!itemAggMap[item.itemName]) {
        itemAggMap[item.itemName] = { quantity: 0, revenue: 0 };
      }
      itemAggMap[item.itemName].quantity += item.quantity;
      itemAggMap[item.itemName].revenue += item.totalPrice;
    });

    const popularItems = Object.keys(itemAggMap)
      .map((name) => ({
        name,
        quantity: itemAggMap[name].quantity,
        revenue: Math.round((itemAggMap[name].revenue + Number.EPSILON) * 100) / 100,
      }))
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5);

    return NextResponse.json({
      success: true,
      salesChart,
      orderStatusDistribution,
      tableStatusDistribution,
      popularItems,
    });
  } catch (error) {
    console.error('Dashboard charts error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch dashboard charts' }, { status: 500 });
  }
}
