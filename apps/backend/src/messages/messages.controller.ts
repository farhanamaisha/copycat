import {
  Controller,
  Delete,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Req,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { MessagesService } from './messages.service';

interface MessagePayload {
  recipientId: string;
  content: string;
}

interface AuthenticatedRequest {
  user: { userId: string };
}

@Controller('messages')
export class MessagesController {
  constructor(private messagesService: MessagesService) {}

  @Get('conversations')
  @UseGuards(JwtAuthGuard)
  getConversations(@Req() req: AuthenticatedRequest) {
    return this.messagesService.getConversations(req.user.userId);
  }

  @Post('conversations')
  @UseGuards(JwtAuthGuard)
  openConversation(
    @Req() req: AuthenticatedRequest,
    @Body() payload: { recipientId: string },
  ) {
    return this.messagesService.openConversation(
      req.user.userId,
      payload.recipientId,
    );
  }

  @Delete('conversations/:conversationId')
  @UseGuards(JwtAuthGuard)
  deleteConversation(
    @Param('conversationId') conversationId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.messagesService.deleteConversation(
      conversationId,
      req.user.userId,
    );
  }

  @Get(':conversationId')
  @UseGuards(JwtAuthGuard)
  getMessages(
    @Param('conversationId') conversationId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.messagesService.getMessages(conversationId, req.user.userId);
  }

  @Delete(':conversationId/:messageId')
  @UseGuards(JwtAuthGuard)
  deleteMessage(
    @Param('conversationId') conversationId: string,
    @Param('messageId') messageId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.messagesService.deleteMessage(
      conversationId,
      messageId,
      req.user.userId,
    );
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  sendMessage(
    @Req() req: AuthenticatedRequest,
    @Body() payload: MessagePayload,
  ) {
    return this.messagesService.sendMessage(
      req.user.userId,
      payload.recipientId,
      payload.content,
    );
  }
}
