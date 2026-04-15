import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';

export interface MessageSaveJob {
  roomId: string;
  userId: string | null;
  nickname: string;
  content: string;
  type: 'TEXT' | 'SYSTEM';
  createdAt: string;
}

@Processor('message-save')
export class MessageSaveProcessor extends WorkerHost {
  private readonly logger = new Logger(MessageSaveProcessor.name);

  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async process(job: Job<MessageSaveJob>) {
    const { roomId, userId, nickname, content, type, createdAt } = job.data;

    try {
      await this.prisma.message.create({
        data: {
          roomId,
          userId,
          nickname,
          content,
          type,
          createdAt: new Date(createdAt),
        },
      });
    } catch (error) {
      this.logger.error(`Failed to save message: ${error}`);
      throw error;
    }
  }
}
