import { PrismaClient } from '../../generated/prisma/client.js';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import * as bcrypt from 'bcrypt';
import 'dotenv/config';

const adapter = new PrismaMariaDb({
  host: process.env.MARIADB_HOST ?? 'localhost',
  port: parseInt(process.env.MARIADB_PORT ?? '3306'),
  user: process.env.MARIADB_USER ?? 'rchar_user',
  password: process.env.MARIADB_PASSWORD ?? 'rchar_password',
  database: process.env.MARIADB_DATABASE ?? 'rchar',
});

const prisma = new PrismaClient({ adapter });

async function main() {
  const adminEmail = 'admin@rchar.local';

  const existing = await prisma.user.findUnique({
    where: { email: adminEmail },
  });

  if (existing) {
    console.log('관리자 계정이 이미 존재합니다:', adminEmail);
    return;
  }

  const passwordHash = await bcrypt.hash('admin1234!', 10);

  const admin = await prisma.user.create({
    data: {
      email: adminEmail,
      passwordHash,
      nickname: 'Admin',
      role: 'ADMIN',
    },
  });

  console.log('관리자 계정 생성 완료:', admin.email);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
