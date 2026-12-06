import { NextResponse, NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/auth';
import { TableSchema } from '@/lib/validations';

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

    const table = await prisma.diningTable.findUnique({
      where: { id: params.id },
      include: {
        orders: {
          orderBy: { createdAt: 'desc' },
          take: 5,
        },
      },
    });

    if (!table) {
      return NextResponse.json({ success: false, error: 'Table not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, table });
  } catch (error) {
    console.error('Table GET error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch table' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, context: RouteContext) {
  const params = await context.params;
  try {
    const auth = await getAuthenticatedUser(req);
    if (!auth) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const validated = TableSchema.safeParse(body);
    if (!validated.success) {
      return NextResponse.json(
        { success: false, error: validated.error.issues[0].message },
        { status: 400 }
      );
    }

    // Check duplicate tableNumber
    const existing = await prisma.diningTable.findFirst({
      where: {
        tableNumber: validated.data.tableNumber.trim(),
        NOT: { id: params.id },
      },
    });

    if (existing) {
      return NextResponse.json(
        { success: false, error: 'Another table with this number already exists' },
        { status: 400 }
      );
    }

    const table = await prisma.diningTable.update({
      where: { id: params.id },
      data: {
        tableNumber: validated.data.tableNumber.trim(),
        capacity: validated.data.capacity,
        status: validated.data.status,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Table updated successfully',
      table,
    });
  } catch (error) {
    console.error('Table PUT error:', error);
    return NextResponse.json({ success: false, error: 'Failed to update table' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const params = await context.params;
  try {
    const auth = await getAuthenticatedUser(req);
    if (!auth) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    if (auth.role !== 'ADMIN') {
      return NextResponse.json({ success: false, error: 'Admin permission required' }, { status: 403 });
    }

    // Check if table has active orders
    const activeOrdersCount = await prisma.order.count({
      where: {
        tableId: params.id,
        status: { in: ['PENDING', 'PREPARING', 'SERVED'] },
      },
    });

    if (activeOrdersCount > 0) {
      return NextResponse.json(
        {
          success: false,
          error: `Cannot delete table. There are ${activeOrdersCount} active order(s) associated with it. Please complete or cancel them first.`,
        },
        { status: 400 }
      );
    }

    await prisma.diningTable.delete({
      where: { id: params.id },
    });

    return NextResponse.json({
      success: true,
      message: 'Table deleted successfully',
    });
  } catch (error) {
    console.error('Table DELETE error:', error);
    return NextResponse.json({ success: false, error: 'Failed to delete table' }, { status: 500 });
  }
}
