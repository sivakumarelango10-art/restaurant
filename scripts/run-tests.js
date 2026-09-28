const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const prisma = new PrismaClient();

function roundToTwoDecimals(val) {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

function calculateOrderTotals(items, taxRatePercent = 5.0) {
  let subtotal = 0;
  for (const item of items) {
    const qty = Math.max(1, Math.floor(item.quantity || 1));
    const price = Math.max(0, Number(item.unitPrice) || 0);
    subtotal += qty * price;
  }
  subtotal = roundToTwoDecimals(subtotal);
  const taxRate = Math.max(0, Number(taxRatePercent) || 0);
  const taxAmount = roundToTwoDecimals((subtotal * taxRate) / 100);
  const totalAmount = roundToTwoDecimals(subtotal + taxAmount);

  return { subtotal, taxRate, taxAmount, totalAmount };
}

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✓ PASS: ${message}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${message}`);
    failed++;
  }
}

async function runTests() {
  console.log('\n========================================');
  console.log('🧪 RUNNING RMS AUTOMATED TEST SUITE');
  console.log('========================================\n');

  // TEST 1: Billing & Tax Calculations
  console.log('--- Test Suite 1: Billing & Monetary Precision ---');
  const items1 = [
    { quantity: 2, unitPrice: 14.5 },
    { quantity: 1, unitPrice: 11.0 },
  ];
  // Subtotal = 29.00 + 11.00 = 40.00
  // Tax 5% = 2.00
  // Total = 42.00
  const totals1 = calculateOrderTotals(items1, 5.0);
  assert(totals1.subtotal === 40.0, `Expected subtotal 40.00, got ${totals1.subtotal}`);
  assert(totals1.taxAmount === 2.0, `Expected taxAmount 2.00, got ${totals1.taxAmount}`);
  assert(totals1.totalAmount === 42.0, `Expected totalAmount 42.00, got ${totals1.totalAmount}`);

  // Test floating point accuracy (e.g., 0.1 + 0.2 precision)
  const itemsFloat = [
    { quantity: 3, unitPrice: 19.99 },
    { quantity: 7, unitPrice: 4.33 },
  ];
  // 3 * 19.99 = 59.97; 7 * 4.33 = 30.31; subtotal = 90.28
  // 5% tax of 90.28 = 4.514 -> 4.51
  // Total = 94.79
  const totalsFloat = calculateOrderTotals(itemsFloat, 5.0);
  assert(totalsFloat.subtotal === 90.28, `Floating precision subtotal: ${totalsFloat.subtotal}`);
  assert(totalsFloat.taxAmount === 4.51, `Floating precision tax: ${totalsFloat.taxAmount}`);
  assert(totalsFloat.totalAmount === 94.79, `Floating precision total: ${totalsFloat.totalAmount}`);

  // TEST 2: Password Hashing & JWT Verification
  console.log('\n--- Test Suite 2: Authentication Security ---');
  const plainPass = 'SecureAdmin@2026';
  const hashed = await bcrypt.hash(plainPass, 10);
  const isValid = await bcrypt.compare(plainPass, hashed);
  const isInvalid = await bcrypt.compare('WrongPassword', hashed);
  assert(isValid === true, 'Bcrypt correctly verifies valid password');
  assert(isInvalid === false, 'Bcrypt rejects incorrect password');

  const testSecret = 'rms-test-jwt-secret-key-32-chars-ok';
  const token = jwt.sign({ id: 'u1', role: 'ADMIN' }, testSecret, { expiresIn: '1h' });
  const decoded = jwt.verify(token, testSecret);
  assert(decoded.role === 'ADMIN', `JWT successfully decoded with role ${decoded.role}`);

  // TEST 3: Database Verification
  console.log('\n--- Test Suite 3: Database & Relations Verification ---');
  const userCount = await prisma.user.count();
  assert(userCount >= 2, `Database has seeded users (Found: ${userCount})`);

  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' } });
  assert(admin !== null && admin.email === 'admin@restaurant.com', 'Admin account correctly configured in DB');

  const tableCount = await prisma.diningTable.count();
  assert(tableCount >= 6, `Database has dining tables configured (Found: ${tableCount})`);

  const categoryCount = await prisma.category.count();
  assert(categoryCount >= 5, `Database has categories configured (Found: ${categoryCount})`);

  const menuItemCount = await prisma.menuItem.count();
  assert(menuItemCount >= 9, `Database has menu items configured (Found: ${menuItemCount})`);

  const customerCount = await prisma.customer.count();
  assert(customerCount >= 3, `Database has customers configured (Found: ${customerCount})`);

  const ordersCount = await prisma.order.count();
  assert(ordersCount >= 1, `Database has orders configured (Found: ${ordersCount})`);

  // TEST 4: Historical Price Snapshot Verification
  console.log('\n--- Test Suite 4: Historical Order Pricing Snapshot ---');
  const orderWithItems = await prisma.order.findFirst({
    include: { orderItems: true },
  });
  assert(orderWithItems !== null, 'Order exists in DB');
  assert(orderWithItems.orderItems.length > 0, 'Order has itemized records');
  const sampleItem = orderWithItems.orderItems[0];
  assert(sampleItem.unitPrice > 0, `OrderItem preserves unit price: $${sampleItem.unitPrice}`);
  assert(sampleItem.totalPrice === sampleItem.unitPrice * sampleItem.quantity, 'OrderItem total matches quantity * unitPrice');

  // TEST 5: Table Status Consistency
  console.log('\n--- Test Suite 5: Table Status Verification ---');
  const occupiedTable = await prisma.diningTable.findFirst({
    where: { status: 'OCCUPIED' },
  });
  assert(occupiedTable !== null, `Found occupied table ${occupiedTable ? occupiedTable.tableNumber : 'none'}`);

  console.log('\n========================================');
  console.log(`TEST SUMMARY: ${passed} Passed, ${failed} Failed`);
  console.log('========================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests()
  .catch((e) => {
    console.error('Test execution failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
