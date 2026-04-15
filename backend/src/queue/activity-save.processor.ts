import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';

export interface ActivitySaveJob {
  userId: string;
  action: string;
  metadata?: Record<string, any>;
}

@Processor('activity-save')
export class ActivitySaveProcessor extends WorkerHost {
  private readonly logger = new Logger(ActivitySaveProcessor.name);

  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async process(job: Job<ActivitySaveJob>) {
    const { userId, action, metadata } = job.data;

    try {
      await this.prisma.activity.create({
        data: {
          userId,
          action,
          metadata: metadata ?? undefined,
        },
      });
    } catch (error) {
      this.logger.error(`Failed to save activity: ${error}`);
      throw error;
    }
  }
}
