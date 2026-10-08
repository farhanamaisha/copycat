import { Module } from '@nestjs/common';

import { ClonesService } from './clones.service';
import { ClonesController } from './clones.controller';

import { PrismaModule } from '../prisma/prisma.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [
    PrismaModule,
    NotificationsModule,
  ],
  providers: [ClonesService],
  controllers: [ClonesController],
  exports: [ClonesService],
})
export class ClonesModule {}