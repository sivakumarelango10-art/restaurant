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
    const format = searchParams.get('format');

    const customers = await prisma.customer.findMany({
      include: {
        orders: {
          where: { status: { not: 'CANCELLED' } },
          select: { totalAmount: true },
        },
      },
      orderBy: { name: 'asc' },
    });

    const reportData = customers.map((c) => {
      const totalSpending = c.orders.reduce((sum, o) => sum + o.totalAmount, 0);
      return {
        id: c.id,
        name: c.name,
        phone: c.phone,
        email: c.email || '-',
        ordersCount: c.orders.length,
        totalSpending: Math.round((totalSpending + Number.EPSILON) * 100) / 100,
      };
    });

    // Sort by spending descending
    reportData.sort((a, b) => b.totalSpending - a.totalSpending);

    if (format === 'csv') {
      let csv = 'Customer Name,Phone,Email,Total Orders,Total Spending\n';
      reportData.forEach((row) => {
        csv += `"${row.name}","${row.phone}","${row.email}",${row.ordersCount},${row.totalSpending.toFixed(2)}\n`;
      });

      return new Response(csv, {
        headers: {
          'Content-Type': 'text/csv',
          'Content-Disposition': 'attachment; filename="customer-spending-report.csv"',
        },
      });
    }

    return NextResponse.json({ success: true, report: reportData });
  } catch (error) {
    console.error('Customer report error:', error);
    return NextResponse.json({ success: false, error: 'Failed to generate customer report' }, { status: 500 });
  }
}
