
import {
  Controller,
  Get,
  Patch,
  Post,
  Delete,
  Body,
  Param,
  Req,
  UseGuards,
} from '@nestjs/common';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ClonesService } from './clones.service';
import { UpdateCloneDto } from './dto/update-clone.dto';
import { UpdateCloneAvatarDto } from './dto/update-clone-avatar.dto';

type RequestWithUser = {
  user: {
    userId: string;
  };
};

@Controller('clones')
export class ClonesController {
  constructor(private clonesService: ClonesService) {}

  // ============================================================
  // GET MY CLONE
  // ============================================================

  @Get('me')
  @UseGuards(JwtAuthGuard)
  getMyClone(@Req() req: RequestWithUser) {
    return this.clonesService.getClone(req.user.userId);
  }

  @Post('me/presence')
  @UseGuards(JwtAuthGuard)
  updateMyClonePresence(@Req() req: RequestWithUser) {
    return this.clonesService.updatePresence(req.user.userId);
  }

  @Get('avatars')
  getCloneAvatarCatalog() {
    return this.clonesService.getCloneAvatarCatalog();
  }

  @Get('me/avatar')
  @UseGuards(JwtAuthGuard)
  getMyCloneAvatar(@Req() req: RequestWithUser) {
    return this.clonesService.getCloneAvatar(req.user.userId);
  }

  @Patch('me/avatar')
  @UseGuards(JwtAuthGuard)
  updateMyCloneAvatar(
    @Req() req: RequestWithUser,
    @Body() body: UpdateCloneAvatarDto,
  ) {
    return this.clonesService.updateCloneAvatar(
      req.user.userId,
      body.appearance,
    );
  }

  @Delete('me/avatar')
  @UseGuards(JwtAuthGuard)
  resetMyCloneAvatar(@Req() req: RequestWithUser) {
    return this.clonesService.resetCloneAvatar(req.user.userId);
  }

  @Get('user/:userId')
  @UseGuards(JwtAuthGuard)
  getCloneByUserId(@Param('userId') userId: string) {
    return this.clonesService.getCloneByUserId(userId);
  }

  // ============================================================
  // UPDATE MY CLONE
  // ============================================================

  @Patch('me')
  @UseGuards(JwtAuthGuard)
  updateMyClone(
    @Req() req: RequestWithUser,
    @Body() data: UpdateCloneDto,
  ) {
    return this.clonesService.updateClone(
      req.user.userId,
      data,
    );
  }

  // ============================================================
  // TRAIN CLONE
  // ============================================================

  @Post('me/train')
  @UseGuards(JwtAuthGuard)
  trainClone(
    @Req() req: RequestWithUser,
    @Body() body: { traitName: string; delta: number },
  ) {
    return this.clonesService.updateTraitScore(
      req.user.userId,
      body.traitName,
      body.delta,
    );
  }

  // ============================================================
  // CHAT WITH CLONE
  // ============================================================

  @Post('chat')
  @UseGuards(JwtAuthGuard)
  chatWithClone(
    @Req() req: RequestWithUser,
    @Body() body: { message: string },
  ) {
    return this.clonesService.chatWithClone(
      req.user.userId,
      body.message,
    );
  }

  // ============================================================
  // CHAT HISTORY
  // ============================================================

  @Get('chat/history')
  @UseGuards(JwtAuthGuard)
  getChatHistory(@Req() req: RequestWithUser) {
    return this.clonesService.getChatHistory(req.user.userId);
  }

  // ============================================================
  // CLONE MEMORY
  // ============================================================

  @Get('me/memories')
  @UseGuards(JwtAuthGuard)
  getMemories(@Req() req: RequestWithUser) {
    return this.clonesService.getMemories(req.user.userId);
  }

  @Post('me/memories')
  @UseGuards(JwtAuthGuard)
  createMemory(
    @Req() req: RequestWithUser,
    @Body()
    body: {
      memory: string;
      importance?: number;
    },
  ) {
    return this.clonesService.createMemory(
      req.user.userId,
      body.memory,
      body.importance,
    );
  }

  @Delete('me/memories/:memoryId')
  @UseGuards(JwtAuthGuard)
  deleteMemory(
    @Req() req: RequestWithUser,
    @Param('memoryId') memoryId: string,
  ) {
    return this.clonesService.deleteMemory(
      req.user.userId,
      memoryId,
    );
  }
}