import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { MessageSaveJob } from '../queue/message-save.processor';

@Injectable()
export class ChatService {
  private readonly CACHE_PREFIX = 'chat:room:';
  private readonly CACHE_MAX_MESSAGES = 50;
  private readonly CACHE_TTL = 3600;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    @InjectQueue('message-save') private readonly messageSaveQueue: Queue,
  ) {}

  async sendMessage(
    roomId: string,
    userId: string | null,
    nickname: string,
    content: string,
  ) {
    const now = new Date();

    const messageData = {
      id: crypto.randomUUID(),
      roomId,
      userId,
      nickname,
      content,
      type: 'TEXT' as const,
      createdAt: now.toISOString(),
    };

    // Redis 캐시에 즉시 추가
    const cacheKey = `${this.CACHE_PREFIX}${roomId}`;
    await this.redis.lpush(cacheKey, JSON.stringify(messageData));
    await this.redis.ltrim(cacheKey, 0, this.CACHE_MAX_MESSAGES - 1);
    await this.redis.expire(cacheKey, this.CACHE_TTL);

    // BullMQ로 DB 저장 비동기 처리
    const job: MessageSaveJob = {
      roomId,
      userId,
      nickname,
      content,
      type: 'TEXT',
      createdAt: now.toISOString(),
    };
    await this.messageSaveQueue.add('save', job);

    return messageData;
  }

  async getRecentMessages(roomId: string, limit = 50) {
    const cacheKey = `${this.CACHE_PREFIX}${roomId}`;

    // Redis 캐시 확인
    const cached = await this.redis.lrange(cacheKey, 0, limit - 1);

    if (cached.length > 0) {
      return cached.map((msg) => JSON.parse(msg)).reverse();
    }

    // 캐시 미스 시 DB에서 조회
    const messages = await this.prisma.message.findMany({
      where: { roomId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: {
        id: true,
        roomId: true,
        userId: true,
        nickname: true,
        content: true,
        type: true,
        createdAt: true,
      },
    });

    // Redis에 캐시
    if (messages.length > 0) {
      const pipeline = this.redis.pipeline();
      for (const msg of messages) {
        pipeline.rpush(cacheKey, JSON.stringify(msg));
      }
      pipeline.expire(cacheKey, this.CACHE_TTL);
      await pipeline.exec();
    }

    return messages.reverse();
  }

  async getMessageHistory(roomId: string, page = 1, limit = 50) {
    const skip = (page - 1) * limit;

    const [messages, total] = await Promise.all([
      this.prisma.message.findMany({
        where: { roomId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          roomId: true,
          userId: true,
          nickname: true,
          content: true,
          type: true,
          createdAt: true,
        },
      }),
      this.prisma.message.count({ where: { roomId } }),
    ]);

    return {
      data: messages.reverse(),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }
}
