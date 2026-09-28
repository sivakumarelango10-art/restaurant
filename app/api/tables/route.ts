import { NextResponse, NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/auth';
import { TableSchema } from '@/lib/validations';

export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthenticatedUser(req);
    if (!auth) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');
    const search = searchParams.get('search');

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = {};
    if (status && status !== 'ALL') {
      where.status = status;
    }
    if (search) {
      where.tableNumber = { contains: search };
    }

    const tables = await prisma.diningTable.findMany({
      where,
      include: {
        orders: {
          where: {
            status: { in: ['PENDING', 'PREPARING', 'SERVED'] },
          },
          select: {
            id: true,
            orderNumber: true,
            status: true,
            totalAmount: true,
            customer: {
              select: { name: true, phone: true },
            },
            orderItems: {
              select: { itemName: true, quantity: true },
            },
          },
        },
      },
      orderBy: { tableNumber: 'asc' },
    });

    return NextResponse.json({ success: true, tables });
  } catch (error) {
    console.error('Tables GET error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch tables' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthenticatedUser(req);
    if (!auth) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    if (auth.role !== 'ADMIN') {
      return NextResponse.json({ success: false, error: 'Admin permission required' }, { status: 403 });
    }

    const body = await req.json();
    const validated = TableSchema.safeParse(body);
    if (!validated.success) {
      return NextResponse.json(
        { success: false, error: validated.error.errors[0].message },
        { status: 400 }
      );
    }

    const existing = await prisma.diningTable.findUnique({
      where: { tableNumber: validated.data.tableNumber.trim() },
    });

    if (existing) {
      return NextResponse.json(
        { success: false, error: 'Table number already exists' },
        { status: 400 }
      );
    }

    const table = await prisma.diningTable.create({
      data: {
        tableNumber: validated.data.tableNumber.trim(),
        capacity: validated.data.capacity,
        status: validated.data.status,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Table created successfully',
      table,
    });
  } catch (error) {
    console.error('Table POST error:', error);
    return NextResponse.json({ success: false, error: 'Failed to create table' }, { status: 500 });
  }
}
