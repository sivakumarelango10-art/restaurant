import { NextResponse, NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/auth';
import { MenuItemSchema } from '@/lib/validations';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(req: NextRequest, context: RouteContext) {
  const params = await context.params;
  try {
    const item = await prisma.menuItem.findUnique({
      where: { id: params.id },
      include: {
        category: true,
      },
    });

    if (!item) {
      return NextResponse.json({ success: false, error: 'Menu item not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, item });
  } catch (error) {
    console.error('Menu item GET error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch menu item' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, context: RouteContext) {
  const params = await context.params;
  try {
    const auth = await getAuthenticatedUser(req);
    if (!auth) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    if (auth.role !== 'ADMIN') {
      return NextResponse.json({ success: false, error: 'Admin permission required' }, { status: 403 });
    }

    const body = await req.json();
    const validated = MenuItemSchema.safeParse(body);
    if (!validated.success) {
      return NextResponse.json(
        { success: false, error: validated.error.issues[0].message },
        { status: 400 }
      );
    }

    const item = await prisma.menuItem.update({
      where: { id: params.id },
      data: {
        name: validated.data.name.trim(),
        description: validated.data.description?.trim(),
        price: validated.data.price,
        categoryId: validated.data.categoryId,
        isAvailable: validated.data.isAvailable,
        image: validated.data.image || null,
      },
      include: {
        category: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Menu item updated successfully',
      item,
    });
  } catch (error) {
    console.error('Menu item PUT error:', error);
    return NextResponse.json({ success: false, error: 'Failed to update menu item' }, { status: 500 });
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

    await prisma.menuItem.delete({
      where: { id: params.id },
    });

    return NextResponse.json({
      success: true,
      message: 'Menu item deleted successfully',
    });
  } catch (error) {
    console.error('Menu item DELETE error:', error);
    return NextResponse.json({ success: false, error: 'Failed to delete menu item' }, { status: 500 });
  }
}
