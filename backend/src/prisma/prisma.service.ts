import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '../../generated/prisma/client.js';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor(configService: ConfigService) {
    const adapter = new PrismaMariaDb({
      host: configService.get<string>('MARIADB_HOST', 'localhost'),
      port: configService.get<number>('MARIADB_PORT', 3306),
      user: configService.get<string>('MARIADB_USER', 'rchar_user'),
      password: configService.get<string>('MARIADB_PASSWORD', 'rchar_password'),
      database: configService.get<string>('MARIADB_DATABASE', 'rchar'),
      connectionLimit: 10,
    });
    super({ adapter });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
