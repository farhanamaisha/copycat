import { Module } from '@nestjs/common';
import { ClowdersController } from './clowders.controller';
import { ClowdersService } from './clowders.service';

@Module({
  controllers: [ClowdersController],
  providers: [ClowdersService],
  exports: [ClowdersService],
})
export class ClowdersModule {}