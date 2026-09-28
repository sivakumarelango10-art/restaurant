const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting restaurant database seed...');

  // 1. Restaurant Settings
  await prisma.restaurantSetting.upsert({
    where: { id: 'default-settings' },
    update: {
      currency: '₹',
      phone: '+91 98765 43210',
      timeZone: 'Asia/Kolkata',
    },
    create: {
      id: 'default-settings',
      name: 'The Grand Bistro',
      tagline: 'Modern Dining & Lounge',
      address: '42 Gourmet Boulevard, Connaught Place, New Delhi',
      phone: '+91 98765 43210',
      email: 'hello@grandbistro.com',
      currency: '₹',
      taxRate: 5.0,
      receiptFooter: 'Thank you for dining with us! Please come again.',
      timeZone: 'Asia/Kolkata',
    },
  });
  console.log('✓ Restaurant settings seeded');

  // 2. Users (Admin & Staff)
  const hashedAdminPassword = await bcrypt.hash('Admin@1234', 10);
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@restaurant.com' },
    update: { phone: '+91 98200 11223' },
    create: {
      name: 'Executive Admin',
      email: 'admin@restaurant.com',
      password: hashedAdminPassword,
      role: 'ADMIN',
      phone: '+91 98200 11223',
    },
  });

  const hashedStaffPassword = await bcrypt.hash('Staff@1234', 10);
  const staffUser = await prisma.user.upsert({
    where: { email: 'staff@restaurant.com' },
    update: { phone: '+91 98300 22334' },
    create: {
      name: 'Alex Staff',
      email: 'staff@restaurant.com',
      password: hashedStaffPassword,
      role: 'STAFF',
      phone: '+91 98300 22334',
    },
  });
  console.log('✓ Admin and Staff accounts seeded');

  // 3. Dining Tables
  const tablesData = [
    { tableNumber: 'Table 1', capacity: 2, status: 'AVAILABLE' },
    { tableNumber: 'Table 2', capacity: 4, status: 'OCCUPIED' },
    { tableNumber: 'Table 3', capacity: 4, status: 'AVAILABLE' },
    { tableNumber: 'Table 4', capacity: 6, status: 'AVAILABLE' },
    { tableNumber: 'Table 5', capacity: 8, status: 'RESERVED' },
    { tableNumber: 'Table 6', capacity: 2, status: 'AVAILABLE' },
  ];

  const createdTables = [];
  for (const t of tablesData) {
    const table = await prisma.diningTable.upsert({
      where: { tableNumber: t.tableNumber },
      update: { status: t.status, capacity: t.capacity },
      create: t,
    });
    createdTables.push(table);
  }
  console.log(`✓ ${createdTables.length} Dining tables seeded`);

  // 4. Categories
  const categoriesData = [
    { name: 'Appetizers', description: 'Crispy, savory starters to kick off your dining experience' },
    { name: 'Main Course', description: 'Handcrafted signature chef specials, steaks, and entrees' },
    { name: 'Pasta & Pizza', description: 'Stone-baked artisan pizzas and fresh house-made pasta' },
    { name: 'Beverages', description: 'Artisanal cocktails, mocktails, fresh fruit juices and blends' },
    { name: 'Desserts', description: 'Indulgent gourmet pastries, chocolates, and ice cream delights' },
  ];

  const createdCategories = {};
  for (const c of categoriesData) {
    const cat = await prisma.category.upsert({
      where: { name: c.name },
      update: { description: c.description },
      create: c,
    });
    createdCategories[c.name] = cat.id;
  }
  console.log('✓ Categories seeded');

  // 5. Menu Items
  const menuItemsData = [
    {
      name: 'Crispy Calamari',
      description: 'Golden fried calamari rings served with lemon garlic aioli and marinara',
      price: 320.0,
      categoryName: 'Appetizers',
      isAvailable: true,
      image: 'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?w=600&auto=format&fit=crop&q=80',
    },
    {
      name: 'Truffle Bruschetta',
      description: 'Toasted sourdough with vine-ripened tomatoes, fresh basil, and white truffle oil',
      price: 240.0,
      categoryName: 'Appetizers',
      isAvailable: true,
      image: 'https://images.unsplash.com/photo-1572695157366-5e585ab2b69f?w=600&auto=format&fit=crop&q=80',
    },
    {
      name: 'Pan-Seared Ribeye Steak',
      description: 'Prime 12oz ribeye served with roasted garlic butter, asparagus, and mashed potatoes',
      price: 680.0,
      categoryName: 'Main Course',
      isAvailable: true,
      image: 'https://images.unsplash.com/photo-1558030006-450675393462?w=600&auto=format&fit=crop&q=80',
    },
    {
      name: 'Grilled Atlantic Salmon',
      description: 'Fresh salmon fillet with dill cream sauce, wild rice, and seasonal greens',
      price: 580.0,
      categoryName: 'Main Course',
      isAvailable: true,
      image: 'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?w=600&auto=format&fit=crop&q=80',
    },
    {
      name: 'Margherita Woodfired Pizza',
      description: 'San Marzano tomato sauce, fresh buffalo mozzarella, and aromatic basil leaves',
      price: 390.0,
      categoryName: 'Pasta & Pizza',
      isAvailable: true,
      image: 'https://images.unsplash.com/photo-1604382355076-af4b0eb60143?w=600&auto=format&fit=crop&q=80',
    },
    {
      name: 'Truffle Mushroom Fettuccine',
      description: 'Handmade fettuccine tossed in a rich parmesan truffle cream sauce with wild porcini',
      price: 420.0,
      categoryName: 'Pasta & Pizza',
      isAvailable: true,
      image: 'https://images.unsplash.com/photo-1621996346565-e3d5d6281242?w=600&auto=format&fit=crop&q=80',
    },
    {
      name: 'Signature Berry Mocktail',
      description: 'Refreshing blend of wild blackberries, fresh mint, lime juice, and sparkling soda',
      price: 180.0,
      categoryName: 'Beverages',
      isAvailable: true,
      image: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=600&auto=format&fit=crop&q=80',
    },
    {
      name: 'Iced Caramel Macchiato',
      description: 'Freshly brewed espresso over chilled milk, vanilla syrup, and rich caramel drizzle',
      price: 160.0,
      categoryName: 'Beverages',
      isAvailable: true,
      image: 'https://images.unsplash.com/photo-1517701604599-bb29b565090c?w=600&auto=format&fit=crop&q=80',
    },
    {
      name: 'Molten Lava Chocolate Cake',
      description: 'Warm chocolate cake with a molten Belgian core, served with Madagascar vanilla gelato',
      price: 220.0,
      categoryName: 'Desserts',
      isAvailable: true,
      image: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=600&auto=format&fit=crop&q=80',
    },
  ];

  const createdMenuItems = [];
  for (const item of menuItemsData) {
    const categoryId = createdCategories[item.categoryName];
    // Check if item exists
    const existing = await prisma.menuItem.findFirst({
      where: { name: item.name },
    });
    let saved;
    if (existing) {
      saved = await prisma.menuItem.update({
        where: { id: existing.id },
        data: {
          price: item.price,
          description: item.description,
          image: item.image,
          isAvailable: item.isAvailable,
          categoryId,
        },
      });
    } else {
      saved = await prisma.menuItem.create({
        data: {
          name: item.name,
          description: item.description,
          price: item.price,
          categoryId,
          isAvailable: item.isAvailable,
          image: item.image,
        },
      });
    }
    createdMenuItems.push(saved);
  }
  console.log(`✓ ${createdMenuItems.length} Menu items seeded`);

  // 6. Customers
  const customersData = [
    { name: 'Rahul Sharma', phone: '+91 98450 12345', email: 'rahul.sharma@example.com', address: '12 Indiranagar, Bengaluru' },
    { name: 'Priya Patel', phone: '+91 98190 23456', email: 'priya.p@example.com', address: '88 Bandra West, Mumbai' },
    { name: 'Ananya Iyer', phone: '+91 97411 34567', email: 'ananya.iyer@example.com', address: '50 Alwarpet, Chennai' },
  ];

  const createdCustomers = [];
  for (const cust of customersData) {
    const existing = await prisma.customer.findFirst({
      where: { phone: cust.phone },
    });
    let c;
    if (existing) {
      c = await prisma.customer.update({
        where: { id: existing.id },
        data: cust,
      });
    } else {
      c = await prisma.customer.create({
        data: cust,
      });
    }
    createdCustomers.push(c);
  }
  console.log(`✓ ${createdCustomers.length} Customers seeded`);

  // 7. Sample Initial Orders & Payments
  // Check if orders exist
  const existingOrdersCount = await prisma.order.count();
  if (existingOrdersCount === 0) {
    // Order 1: Completed order for customer 1 on Table 1
    const order1Items = [
      { menuItemId: createdMenuItems[0].id, itemName: createdMenuItems[0].name, quantity: 2, unitPrice: createdMenuItems[0].price, totalPrice: createdMenuItems[0].price * 2 },
      { menuItemId: createdMenuItems[2].id, itemName: createdMenuItems[2].name, quantity: 2, unitPrice: createdMenuItems[2].price, totalPrice: createdMenuItems[2].price * 2 },
      { menuItemId: createdMenuItems[6].id, itemName: createdMenuItems[6].name, quantity: 2, unitPrice: createdMenuItems[6].price, totalPrice: createdMenuItems[6].price * 2 },
    ];
    const subtotal1 = order1Items.reduce((acc, cur) => acc + cur.totalPrice, 0);
    const taxRate1 = 5.0;
    const taxAmount1 = Math.round((subtotal1 * taxRate1) / 100 * 100) / 100;
    const totalAmount1 = Math.round((subtotal1 + taxAmount1) * 100) / 100;

    const order1 = await prisma.order.create({
      data: {
        orderNumber: 'ORD-1001',
        customerId: createdCustomers[0].id,
        tableId: createdTables[0].id,
        userId: staffUser.id,
        status: 'COMPLETED',
        subtotal: subtotal1,
        taxRate: taxRate1,
        taxAmount: taxAmount1,
        totalAmount: totalAmount1,
        notes: 'Customer requested steak medium rare.',
        orderItems: {
          create: order1Items,
        },
      },
    });

    await prisma.payment.create({
      data: {
        paymentNumber: 'PAY-1001',
        orderId: order1.id,
        amount: totalAmount1,
        method: 'CARD',
        status: 'PAID',
        transactionRef: 'TXN-9847291',
        notes: 'Paid via Visa contactless',
      },
    });

    // Order 2: Active / Preparing order for customer 2 on Table 2
    const order2Items = [
      { menuItemId: createdMenuItems[4].id, itemName: createdMenuItems[4].name, quantity: 1, unitPrice: createdMenuItems[4].price, totalPrice: createdMenuItems[4].price },
      { menuItemId: createdMenuItems[5].id, itemName: createdMenuItems[5].name, quantity: 1, unitPrice: createdMenuItems[5].price, totalPrice: createdMenuItems[5].price },
      { menuItemId: createdMenuItems[7].id, itemName: createdMenuItems[7].name, quantity: 2, unitPrice: createdMenuItems[7].price, totalPrice: createdMenuItems[7].price * 2 },
    ];
    const subtotal2 = order2Items.reduce((acc, cur) => acc + cur.totalPrice, 0);
    const taxAmount2 = Math.round((subtotal2 * 5.0) / 100 * 100) / 100;
    const totalAmount2 = Math.round((subtotal2 + taxAmount2) * 100) / 100;

    await prisma.order.create({
      data: {
        orderNumber: 'ORD-1002',
        customerId: createdCustomers[1].id,
        tableId: createdTables[1].id,
        userId: adminUser.id,
        status: 'PREPARING',
        subtotal: subtotal2,
        taxRate: 5.0,
        taxAmount: taxAmount2,
        totalAmount: totalAmount2,
        notes: 'Extra parmesan on pasta',
        orderItems: {
          create: order2Items,
        },
      },
    });

    console.log('✓ Initial demonstration orders and payments seeded');
  }

  console.log('🎉 Seed completed successfully!');
  console.log('Admin login: admin@restaurant.com / Admin@1234');
  console.log('Staff login: staff@restaurant.com / Staff@1234');
}

main()
  .catch((e) => {
    console.error('Error during database seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
