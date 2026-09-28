const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('🔄 Configuring Prisma for MySQL database...');

const mysqlSchemaPath = path.join(__dirname, '..', 'prisma', 'schema.mysql.prisma');
const targetSchemaPath = path.join(__dirname, '..', 'prisma', 'schema.prisma');

if (fs.existsSync(mysqlSchemaPath)) {
  fs.copyFileSync(mysqlSchemaPath, targetSchemaPath);
  console.log('✓ prisma/schema.prisma updated for MySQL provider.');
}

console.log('\nMake sure your .env has your MySQL connection string, e.g.:');
console.log('DATABASE_URL="mysql://root:password@localhost:3306/restaurant_db"\n');

try {
  console.log('Generating Prisma Client for MySQL...');
  execSync('npx prisma generate', { stdio: 'inherit' });
  console.log('✓ Prisma client generated for MySQL.');
} catch (e) {
  console.error('Note: Run "npx prisma db push" once your MySQL server is running.');
}
