import { Module } from '@nestjs/common';
import { ClowdersController } from './clowders.controller';
import { ClowdersService } from './clowders.service';
import { ClowderChallengesController } from './clowder-challenges.controller';
import { ClowderChallengesService } from './clowder-challenges.service';
import { AiModule } from '../ai/ai.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule, AiModule, NotificationsModule],
  controllers: [ClowdersController, ClowderChallengesController],
  providers: [ClowdersService, ClowderChallengesService],
  exports: [ClowdersService, ClowderChallengesService],
})
export class ClowdersModule {}