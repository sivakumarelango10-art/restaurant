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
    const method = searchParams.get('method');
    const status = searchParams.get('status');
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const format = searchParams.get('format');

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

    const payments = await prisma.payment.findMany({
      where,
      include: {
        order: {
          select: {
            orderNumber: true,
            customer: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const reportData = payments.map((p) => ({
      paymentNumber: p.paymentNumber,
      orderNumber: p.order?.orderNumber || '-',
      customer: p.order?.customer?.name || 'Walk-in',
      amount: p.amount,
      method: p.method,
      status: p.status,
      transactionRef: p.transactionRef || '-',
      date: p.createdAt.toISOString().split('T')[0],
    }));

    if (format === 'csv') {
      let csv = 'Payment ID,Order ID,Customer,Amount,Payment Method,Status,Transaction Ref,Date\n';
      reportData.forEach((row) => {
        csv += `"${row.paymentNumber}","${row.orderNumber}","${row.customer}",${row.amount.toFixed(2)},"${row.method}","${row.status}","${row.transactionRef}","${row.date}"\n`;
      });

      return new Response(csv, {
        headers: {
          'Content-Type': 'text/csv',
          'Content-Disposition': 'attachment; filename="payments-report.csv"',
        },
      });
    }

    return NextResponse.json({ success: true, report: reportData });
  } catch (error) {
    console.error('Payments report error:', error);
    return NextResponse.json({ success: false, error: 'Failed to generate payments report' }, { status: 500 });
  }
}
