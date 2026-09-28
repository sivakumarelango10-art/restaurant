import { NextResponse, NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthenticatedUser(req);
    if (!auth) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    // Fetch recent pending or preparing orders
    const recentOrders = await prisma.order.findMany({
      where: {
        status: { in: ['PENDING', 'PREPARING'] },
      },
      include: {
        table: true,
        customer: true,
        orderItems: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 6,
    });

    // Fetch out of stock items
    const outOfStockItems = await prisma.menuItem.findMany({
      where: { isAvailable: false },
      include: { category: true },
      take: 4,
    });

    // Fetch latest payments
    const recentPayments = await prisma.payment.findMany({
      include: { order: true },
      orderBy: { createdAt: 'desc' },
      take: 4,
    });

    // Build notification objects
    const notifications: Array<{
      id: string;
      title: string;
      message: string;
      type: 'order' | 'stock' | 'payment' | 'system';
      time: string;
      timestamp: number;
      link: string;
      severity: 'info' | 'warning' | 'success';
    }> = [];

    // Order notifications
    for (const order of recentOrders) {
      const itemsCount = order.orderItems.reduce((acc, i) => acc + i.quantity, 0);
      const tableName = order.table ? `Table ${order.table.tableNumber}` : 'Takeout';
      notifications.push({
        id: `ord-${order.id}`,
        title: `Order ${order.orderNumber} - ${order.status}`,
        message: `${tableName} • ${itemsCount} items • ₹${order.totalAmount.toFixed(2)}`,
        type: 'order',
        time: new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        timestamp: new Date(order.createdAt).getTime(),
        link: '/orders',
        severity: order.status === 'PENDING' ? 'warning' : 'info',
      });
    }

    // Out-of-stock menu alerts
    for (const item of outOfStockItems) {
      notifications.push({
        id: `stock-${item.id}`,
        title: `Out of Stock: ${item.name}`,
        message: `${item.category.name} is currently unavailable for customer ordering`,
        type: 'stock',
        time: 'Active Alert',
        timestamp: new Date(item.updatedAt).getTime(),
        link: '/menu',
        severity: 'warning',
      });
    }

    // Payment notifications
    for (const payment of recentPayments) {
      notifications.push({
        id: `pay-${payment.id}`,
        title: `Payment Received (₹${payment.amount.toFixed(2)})`,
        message: `Order #${payment.order.orderNumber} settled via ${payment.method}`,
        type: 'payment',
        time: new Date(payment.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        timestamp: new Date(payment.createdAt).getTime(),
        link: '/billing',
        severity: 'success',
      });
    }

    // Sort by timestamp descending
    notifications.sort((a, b) => b.timestamp - a.timestamp);

    return NextResponse.json({
      success: true,
      notifications,
      unreadCount: notifications.length,
    });
  } catch (error) {
    console.error('Notifications API error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch notifications' }, { status: 500 });
  }
}
