const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('🔄 Configuring Prisma for local SQLite database...');

const targetSchemaPath = path.join(__dirname, '..', 'prisma', 'schema.prisma');
let content = fs.readFileSync(targetSchemaPath, 'utf8');

content = content.replace('provider = "mysql"', 'provider = "sqlite"');
content = content.replace(/@db\.Text/g, '');

fs.writeFileSync(targetSchemaPath, content);
console.log('✓ prisma/schema.prisma updated for SQLite provider.');

try {
  execSync('npx prisma generate', { stdio: 'inherit' });
  console.log('✓ Prisma client generated for SQLite.');
} catch (e) {
  console.error(e);
}
