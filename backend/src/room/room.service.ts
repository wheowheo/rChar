import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { CreateRoomDto } from './dto/create-room.dto';

@Injectable()
export class RoomService {
  private readonly MATCH_QUEUE_KEY = 'match:queue:1v1';
  private readonly VOICE_MATCH_QUEUE_KEY = 'match:queue:voice';

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async createRoom(dto: CreateRoomDto) {
    const maxMembers = dto.type === 'RANDOM_1V1' ? 2 : (dto.maxMembers ?? 4);

    const room = await this.prisma.room.create({
      data: {
        type: dto.type,
        maxMembers,
        status: 'WAITING',
      },
    });

    return room;
  }

  async joinRoom(roomId: string, sessionId: string, nickname: string) {
    const room = await this.prisma.room.findUnique({
      where: { id: roomId },
      include: { members: { where: { leftAt: null } } },
    });

    if (!room) {
      throw new NotFoundException('방을 찾을 수 없습니다');
    }

    if (room.status === 'CLOSED') {
      throw new BadRequestException('종료된 방입니다');
    }

    if (room.members.length >= room.maxMembers) {
      throw new BadRequestException('방이 가득 찼습니다');
    }

    const existingMember = room.members.find(
      (m) => m.sessionId === sessionId,
    );
    if (existingMember) {
      throw new BadRequestException('이미 방에 참여 중입니다');
    }

    const member = await this.prisma.roomMember.create({
      data: {
        roomId,
        sessionId,
        nickname,
      },
    });

    const updatedRoom = await this.prisma.room.update({
      where: { id: roomId },
      data: {
        status:
          room.members.length + 1 >= 2 ? 'ACTIVE' : 'WAITING',
      },
      include: { members: { where: { leftAt: null } } },
    });

    return updatedRoom;
  }

  async leaveRoom(roomId: string, sessionId: string) {
    const member = await this.prisma.roomMember.findFirst({
      where: { roomId, sessionId, leftAt: null },
    });

    if (!member) {
      throw new NotFoundException('방 참여 정보를 찾을 수 없습니다');
    }

    await this.prisma.roomMember.update({
      where: { id: member.id },
      data: { leftAt: new Date() },
    });

    const activeMembers = await this.prisma.roomMember.count({
      where: { roomId, leftAt: null },
    });

    if (activeMembers === 0) {
      await this.prisma.room.update({
        where: { id: roomId },
        data: { status: 'CLOSED', closedAt: new Date() },
      });
    }

    return { left: true, remainingMembers: activeMembers };
  }

  async findById(roomId: string) {
    const room = await this.prisma.room.findUnique({
      where: { id: roomId },
      include: { members: { where: { leftAt: null } } },
    });

    if (!room) {
      throw new NotFoundException('방을 찾을 수 없습니다');
    }

    return room;
  }

  async findActiveRooms() {
    return this.prisma.room.findMany({
      where: { status: { in: ['WAITING', 'ACTIVE'] } },
      include: {
        members: { where: { leftAt: null } },
        _count: { select: { members: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async joinRandomMatch(sessionId: string, nickname: string): Promise<{
    status: 'matched' | 'waiting';
    roomId?: string;
  }> {
    const score = Date.now();
    const memberData = JSON.stringify({ sessionId, nickname });

    const queueLength = await this.redis.zcard(this.MATCH_QUEUE_KEY);

    if (queueLength > 0) {
      const waiting = await this.redis.zpopmin(this.MATCH_QUEUE_KEY, 1);

      if (waiting && waiting.length >= 2) {
        const partnerData = JSON.parse(waiting[0]);

        if (partnerData.sessionId === sessionId) {
          await this.redis.zadd(this.MATCH_QUEUE_KEY, score, memberData);
          return { status: 'waiting' };
        }

        const room = await this.createRoom({
          type: 'RANDOM_1V1' as any,
        });

        await this.joinRoom(room.id, partnerData.sessionId, partnerData.nickname);
        await this.joinRoom(room.id, sessionId, nickname);

        return { status: 'matched', roomId: room.id };
      }
    }

    await this.redis.zadd(this.MATCH_QUEUE_KEY, score, memberData);
    return { status: 'waiting' };
  }

  async joinVoiceMatch(sessionId: string, nickname: string): Promise<{
    status: 'matched' | 'waiting';
    roomId?: string;
  }> {
    const score = Date.now();
    const memberData = JSON.stringify({ sessionId, nickname });

    const queueLength = await this.redis.zcard(this.VOICE_MATCH_QUEUE_KEY);

    if (queueLength > 0) {
      const waiting = await this.redis.zpopmin(this.VOICE_MATCH_QUEUE_KEY, 1);

      if (waiting && waiting.length >= 2) {
        const partnerData = JSON.parse(waiting[0]);

        if (partnerData.sessionId === sessionId) {
          await this.redis.zadd(this.VOICE_MATCH_QUEUE_KEY, score, memberData);
          return { status: 'waiting' };
        }

        const room = await this.createRoom({
          type: 'VOICE_1V1' as any,
        });

        await this.joinRoom(room.id, partnerData.sessionId, partnerData.nickname);
        await this.joinRoom(room.id, sessionId, nickname);

        return { status: 'matched', roomId: room.id };
      }
    }

    await this.redis.zadd(this.VOICE_MATCH_QUEUE_KEY, score, memberData);
    return { status: 'waiting' };
  }

  async cancelRandomMatch(sessionId: string) {
    const keys = [this.MATCH_QUEUE_KEY, this.VOICE_MATCH_QUEUE_KEY];
    for (const key of keys) {
      const members = await this.redis.zrange(key, 0, -1);
      for (const member of members) {
        const data = JSON.parse(member);
        if (data.sessionId === sessionId) {
          await this.redis.zrem(key, member);
          return { cancelled: true };
        }
      }
    }
    return { cancelled: false };
  }
}
