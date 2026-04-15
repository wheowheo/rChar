import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { MessageSaveProcessor } from './message-save.processor';
import { ActivitySaveProcessor } from './activity-save.processor';

@Module({
  imports: [
    BullModule.registerQueue({ name: 'message-save' }),
    BullModule.registerQueue({ name: 'activity-save' }),
  ],
  providers: [MessageSaveProcessor, ActivitySaveProcessor],
  exports: [BullModule],
})
export class QueueModule {}
