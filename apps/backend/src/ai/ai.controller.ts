// apps/backend/src/ai/ai.controller.ts
import {
  Controller,
  Delete,
  Get,
  Post,
  Body,
  UseGuards,
  Request,
  Param,
} from '@nestjs/common';
import { AiService } from './ai.service';
import { CloneChatDto } from './dto/chat.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('ai')
@UseGuards(JwtAuthGuard)
export class AiController {
  constructor(private readonly aiService: AiService) {}

  /**y
   * POST /ai/clone/chat
   * Send a message to the authenticated user's Clone.
   * Requires a valid JWT (user must be logged in).
   */
  @Post('clone/chat')
  async chatWithClone(
    @Request() req: { user: { userId: string } },
    @Body() dto: CloneChatDto,
  ) {
    console.log('========== AI CHAT REQUEST ==========');
    console.log('User ID:', req.user.userId);
    console.log('Message:', dto.message);

    try {
      const result = await this.aiService.chatWithClone(
        req.user.userId,
        dto.message,
      );

      console.log('AI CHAT SUCCESS:', result);

      return {
        success: true,
        data: result,
      };
    } catch (error) {
      console.error('========== AI CHAT ERROR ==========');
      console.error(error);
      throw error;
    }
  }

  @Post('clone/:cloneOwnerId/chat')
  async chatWithPublicClone(
    @Request() req: { user: { userId: string } },
    @Param('cloneOwnerId') cloneOwnerId: string,
    @Body() dto: CloneChatDto,
  ) {
    const result = await this.aiService.chatWithClone(
      req.user.userId,
      dto.message,
      cloneOwnerId,
    );

    return { success: true, data: result };
  }

  @Get('clone/:cloneOwnerId/history')
  async getCloneChatHistory(
    @Request() req: { user: { userId: string } },
    @Param('cloneOwnerId') cloneOwnerId: string,
  ) {
    return this.aiService.getCloneChatHistory(req.user.userId, cloneOwnerId);
  }

  @Delete('clone/:cloneOwnerId/history')
  async deleteCloneChatHistory(
    @Request() req: { user: { userId: string } },
    @Param('cloneOwnerId') cloneOwnerId: string,
  ) {
    return this.aiService.deleteCloneChatHistory(req.user.userId, cloneOwnerId);
  }

  @Get('clone/conversations')
  async getCloneConversations(@Request() req: { user: { userId: string } }) {
    return this.aiService.getCloneConversations(req.user.userId);
  }

  /**
   * POST /ai/clone/analyze
   * Analyze a training response and return trait deltas.
   * Used by the training system.
   */
  @Post('clone/analyze')
  async analyzeTraining(@Body() body: { prompt: string; response: string }) {
    const result = await this.aiService.analyzeTrainingResponse(
      body.prompt,
      body.response,
    );
    return { success: true, data: result };
  }
}
