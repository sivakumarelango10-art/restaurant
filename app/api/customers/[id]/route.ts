import { NextResponse, NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/auth';
import { CustomerSchema } from '@/lib/validations';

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

    const customer = await prisma.customer.findUnique({
      where: { id: params.id },
      include: {
        orders: {
          include: {
            table: true,
            orderItems: true,
            payments: true,
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!customer) {
      return NextResponse.json({ success: false, error: 'Customer not found' }, { status: 404 });
    }

    const totalOrders = customer.orders.length;
    const completedOrders = customer.orders.filter((o) => o.status !== 'CANCELLED');
    const totalSpending = completedOrders.reduce((sum, o) => sum + o.totalAmount, 0);

    return NextResponse.json({
      success: true,
      customer: {
        ...customer,
        totalOrders,
        totalSpending: Math.round((totalSpending + Number.EPSILON) * 100) / 100,
      },
    });
  } catch (error) {
    console.error('Customer GET error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch customer details' }, { status: 500 });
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
    const validated = CustomerSchema.safeParse(body);
    if (!validated.success) {
      return NextResponse.json(
        { success: false, error: validated.error.issues[0].message },
        { status: 400 }
      );
    }

    // Check duplicate phone for different customer
    const existing = await prisma.customer.findFirst({
      where: {
        phone: validated.data.phone.trim(),
        NOT: { id: params.id },
      },
    });

    if (existing) {
      return NextResponse.json(
        { success: false, error: 'Another customer with this phone number already exists' },
        { status: 409 }
      );
    }

    const customer = await prisma.customer.update({
      where: { id: params.id },
      data: {
        name: validated.data.name.trim(),
        phone: validated.data.phone.trim(),
        email: validated.data.email?.trim() || null,
        address: validated.data.address?.trim() || null,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Customer updated successfully',
      customer,
    });
  } catch (error) {
    console.error('Customer PUT error:', error);
    return NextResponse.json({ success: false, error: 'Failed to update customer' }, { status: 500 });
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

    // Deleting customer preserves orders (Prisma schema sets customerId to NULL)
    await prisma.customer.delete({
      where: { id: params.id },
    });

    return NextResponse.json({
      success: true,
      message: 'Customer deleted successfully without affecting order history',
    });
  } catch (error) {
    console.error('Customer DELETE error:', error);
    return NextResponse.json({ success: false, error: 'Failed to delete customer' }, { status: 500 });
  }
}
