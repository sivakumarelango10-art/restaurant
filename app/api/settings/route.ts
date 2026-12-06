import { NextResponse, NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/auth';
import { SettingsUpdateSchema } from '@/lib/validations';

export async function GET() {
  try {
    let settings = await prisma.restaurantSetting.findFirst();
    if (!settings) {
      settings = await prisma.restaurantSetting.create({
        data: {
          id: 'default-settings',
          name: 'The Grand Bistro',
          tagline: 'Modern Dining & Lounge',
          address: '42 Gourmet Boulevard, Downtown District',
          phone: '+91 98765 43210',
          email: 'hello@grandbistro.com',
          currency: '₹',
          taxRate: 5.0,
          receiptFooter: 'Thank you for dining with us! Please come again.',
          timeZone: 'Asia/Kolkata',
        },
      });
    }
    return NextResponse.json({ success: true, settings });
  } catch (error) {
    console.error('Settings GET error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch settings' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const auth = await getAuthenticatedUser(req);
    if (!auth) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    if (auth.role !== 'ADMIN') {
      return NextResponse.json({ success: false, error: 'Admin permission required' }, { status: 403 });
    }

    const body = await req.json();
    const validated = SettingsUpdateSchema.safeParse(body);
    if (!validated.success) {
      return NextResponse.json(
        { success: false, error: validated.error.issues[0].message },
        { status: 400 }
      );
    }

    const settings = await prisma.restaurantSetting.upsert({
      where: { id: 'default-settings' },
      update: validated.data,
      create: {
        id: 'default-settings',
        ...validated.data,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Restaurant settings updated successfully',
      settings,
    });
  } catch (error) {
    console.error('Settings PUT error:', error);
    return NextResponse.json({ success: false, error: 'Failed to update settings' }, { status: 500 });
  }
}
