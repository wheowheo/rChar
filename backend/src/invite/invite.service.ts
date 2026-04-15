import { Injectable, BadRequestException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { CreateInviteDto } from './dto/create-invite.dto';

@Injectable()
export class InviteService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateInviteDto) {
    const code = randomBytes(16).toString('hex');
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 1);

    const invite = await this.prisma.invite.create({
      data: {
        code,
        createdBy: userId,
        roomId: dto.roomId ?? null,
        expiresAt,
      },
    });

    return {
      id: invite.id,
      code: invite.code,
      expiresAt: invite.expiresAt,
      roomId: invite.roomId,
    };
  }

  async verify(code: string) {
    const invite = await this.prisma.invite.findUnique({
      where: { code },
    });

    if (!invite) {
      throw new BadRequestException('유효하지 않은 초대 코드입니다');
    }

    if (invite.expiresAt < new Date()) {
      throw new BadRequestException('만료된 초대 코드입니다');
    }

    if (invite.useCount >= invite.maxUses) {
      throw new BadRequestException('초대 코드 사용 횟수를 초과했습니다');
    }

    return {
      valid: true,
      roomId: invite.roomId,
    };
  }

  async use(code: string) {
    const { roomId } = await this.verify(code);

    await this.prisma.$executeRawUnsafe(
      `UPDATE invites SET useCount = useCount + 1 WHERE code = ? AND useCount < maxUses`,
      code,
    ).then((count) => {
      if (count === 0) {
        throw new BadRequestException('초대 코드 사용 횟수를 초과했습니다');
      }
    });

    return { roomId };
  }
}
