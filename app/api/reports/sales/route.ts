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
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const format = searchParams.get('format'); // 'csv' or 'json'

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = { status: 'PAID' };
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

    const payments = await prisma.payment.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        order: {
          select: { orderNumber: true, customer: { select: { name: true } } },
        },
      },
    });

    // Aggregate by day
    const dailyMap: { [key: string]: { date: string; paymentsCount: number; totalSales: number } } = {};
    payments.forEach((p) => {
      const dateKey = p.createdAt.toISOString().split('T')[0];
      if (!dailyMap[dateKey]) {
        dailyMap[dateKey] = { date: dateKey, paymentsCount: 0, totalSales: 0 };
      }
      dailyMap[dateKey].paymentsCount += 1;
      dailyMap[dateKey].totalSales += p.amount;
    });

    const reportData = Object.values(dailyMap).map((d) => ({
      date: d.date,
      paymentsCount: d.paymentsCount,
      totalSales: Math.round((d.totalSales + Number.EPSILON) * 100) / 100,
    }));

    if (format === 'csv') {
      let csv = 'Date,Number of Payments,Total Sales\n';
      reportData.forEach((row) => {
        csv += `"${row.date}",${row.paymentsCount},${row.totalSales.toFixed(2)}\n`;
      });

      return new Response(csv, {
        headers: {
          'Content-Type': 'text/csv',
          'Content-Disposition': 'attachment; filename="sales-report.csv"',
        },
      });
    }

    return NextResponse.json({ success: true, report: reportData });
  } catch (error) {
    console.error('Sales report error:', error);
    return NextResponse.json({ success: false, error: 'Failed to generate sales report' }, { status: 500 });
  }
}
