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

    const orderItems = await prisma.orderItem.findMany({
      where: {
        order: {
          status: { not: 'CANCELLED' },
        },
      },
      include: {
        menuItem: {
          include: { category: true },
        },
      },
    });

    const itemMap: {
      [key: string]: {
        name: string;
        category: string;
        quantity: number;
        revenue: number;
      };
    } = {};

    orderItems.forEach((item) => {
      const name = item.itemName;
      const category = item.menuItem?.category?.name || 'Uncategorized';
      if (!itemMap[name]) {
        itemMap[name] = { name, category, quantity: 0, revenue: 0 };
      }
      itemMap[name].quantity += item.quantity;
      itemMap[name].revenue += item.totalPrice;
    });

    const reportData = Object.values(itemMap)
      .map((item) => ({
        ...item,
        revenue: Math.round((item.revenue + Number.EPSILON) * 100) / 100,
      }))
      .sort((a, b) => b.quantity - a.quantity);

    if (format === 'csv') {
      let csv = 'Menu Item,Category,Quantity Sold,Revenue Generated\n';
      reportData.forEach((row) => {
        csv += `"${row.name}","${row.category}",${row.quantity},${row.revenue.toFixed(2)}\n`;
      });

      return new Response(csv, {
        headers: {
          'Content-Type': 'text/csv',
          'Content-Disposition': 'attachment; filename="popular-items-report.csv"',
        },
      });
    }

    return NextResponse.json({ success: true, report: reportData });
  } catch (error) {
    console.error('Popular items report error:', error);
    return NextResponse.json({ success: false, error: 'Failed to generate popular items report' }, { status: 500 });
  }
}
