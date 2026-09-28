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
    const status = searchParams.get('status');
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const format = searchParams.get('format');

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = {};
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

    const orders = await prisma.order.findMany({
      where,
      include: {
        customer: { select: { name: true } },
        table: { select: { tableNumber: true } },
        orderItems: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    const reportData = orders.map((o) => ({
      orderId: o.orderNumber,
      customer: o.customer?.name || 'Walk-in',
      table: o.table?.tableNumber || 'Takeaway',
      itemsCount: o.orderItems.reduce((acc, i) => acc + i.quantity, 0),
      subtotal: o.subtotal,
      tax: o.taxAmount,
      total: o.totalAmount,
      status: o.status,
      date: o.createdAt.toISOString().split('T')[0],
    }));

    if (format === 'csv') {
      let csv = 'Order Number,Customer,Table,Items,Subtotal,Tax,Total,Status,Date\n';
      reportData.forEach((row) => {
        csv += `"${row.orderId}","${row.customer}","${row.table}",${row.itemsCount},${row.subtotal.toFixed(2)},${row.tax.toFixed(2)},${row.total.toFixed(2)},"${row.status}","${row.date}"\n`;
      });

      return new Response(csv, {
        headers: {
          'Content-Type': 'text/csv',
          'Content-Disposition': 'attachment; filename="orders-report.csv"',
        },
      });
    }

    return NextResponse.json({ success: true, report: reportData });
  } catch (error) {
    console.error('Orders report error:', error);
    return NextResponse.json({ success: false, error: 'Failed to generate orders report' }, { status: 500 });
  }
}
