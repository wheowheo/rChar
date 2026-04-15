import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async getUsers(page = 1, limit = 20, search?: string) {
    const skip = (page - 1) * limit;
    const where = search
      ? {
          OR: [
            { email: { contains: search } },
            { nickname: { contains: search } },
          ],
        }
      : {};

    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip,
        take: limit,
        select: {
          id: true,
          email: true,
          nickname: true,
          role: true,
          createdAt: true,
          _count: {
            select: { sessions: true, messages: true, activities: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.user.count({ where }),
    ]);

    return { data: users, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async getUserDetail(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        nickname: true,
        role: true,
        createdAt: true,
        updatedAt: true,
        activities: {
          orderBy: { createdAt: 'desc' },
          take: 50,
        },
        sessions: {
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
        _count: {
          select: { messages: true, activities: true, sessions: true },
        },
      },
    });

    if (!user) throw new NotFoundException('사용자를 찾을 수 없습니다');
    return user;
  }

  async getRooms(page = 1, limit = 20, status?: string) {
    const skip = (page - 1) * limit;
    const where = status ? { status: status as any } : {};

    const [rooms, total] = await Promise.all([
      this.prisma.room.findMany({
        where,
        skip,
        take: limit,
        include: {
          members: { where: { leftAt: null } },
          _count: { select: { messages: true, members: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.room.count({ where }),
    ]);

    return { data: rooms, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async getMessages(page = 1, limit = 50, roomId?: string) {
    const skip = (page - 1) * limit;
    const where = roomId ? { roomId } : {};

    const [messages, total] = await Promise.all([
      this.prisma.message.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.message.count({ where }),
    ]);

    return { data: messages, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async getStats() {
    const [
      totalUsers,
      totalRooms,
      activeRooms,
      totalMessages,
      totalSessions,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.room.count(),
      this.prisma.room.count({ where: { status: { in: ['WAITING', 'ACTIVE'] } } }),
      this.prisma.message.count(),
      this.prisma.session.count({ where: { expiresAt: { gt: new Date() } } }),
    ]);

    return {
      totalUsers,
      totalRooms,
      activeRooms,
      totalMessages,
      activeSessions: totalSessions,
    };
  }
}
