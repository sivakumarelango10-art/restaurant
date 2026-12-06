import { NextResponse, NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/auth';
import { CustomerSchema } from '@/lib/validations';

export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthenticatedUser(req);
    if (!auth) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get('search') || '';
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '50', 10);
    const skip = (page - 1) * limit;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = {};
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { phone: { contains: search } },
        { email: { contains: search } },
      ];
    }

    const [total, rawCustomers] = await Promise.all([
      prisma.customer.count({ where }),
      prisma.customer.findMany({
        where,
        include: {
          orders: {
            where: {
              status: { not: 'CANCELLED' },
            },
            select: {
              totalAmount: true,
              status: true,
            },
          },
          _count: {
            select: { orders: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
    ]);

    // Calculate dynamic spending and order stats
    const customers = rawCustomers.map((cust) => {
      const totalSpending = cust.orders.reduce((sum, ord) => sum + (ord.totalAmount || 0), 0);
      return {
        id: cust.id,
        name: cust.name,
        phone: cust.phone,
        email: cust.email,
        address: cust.address,
        createdAt: cust.createdAt,
        totalOrders: cust._count.orders,
        totalSpending: Math.round((totalSpending + Number.EPSILON) * 100) / 100,
      };
    });

    return NextResponse.json({
      success: true,
      customers,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Customers GET error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch customers' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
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

    // Check for existing customer with same phone number
    const existing = await prisma.customer.findFirst({
      where: { phone: validated.data.phone.trim() },
    });

    if (existing) {
      return NextResponse.json(
        { success: false, error: 'A customer with this phone number already exists', existingCustomer: existing },
        { status: 409 }
      );
    }

    const customer = await prisma.customer.create({
      data: {
        name: validated.data.name.trim(),
        phone: validated.data.phone.trim(),
        email: validated.data.email?.trim() || null,
        address: validated.data.address?.trim() || null,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Customer created successfully',
      customer,
    });
  } catch (error) {
    console.error('Customers POST error:', error);
    return NextResponse.json({ success: false, error: 'Failed to create customer' }, { status: 500 });
  }
}
