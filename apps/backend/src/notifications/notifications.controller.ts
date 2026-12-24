import {
  Controller,
  Get,
  Patch,
  Delete,
  Post,
  Param,
  Query,
  Body,
  Req,
  UseGuards,
} from '@nestjs/common';
import { IsNotEmpty, IsString, IsUrl, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

import { NotificationsService } from './notifications.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

type RequestWithUser = {
  user: {
    userId: string;
  };
};

class PushSubscriptionKeysDto {
  @IsString()
  @IsNotEmpty()
  p256dh: string;

  @IsString()
  @IsNotEmpty()
  auth: string;
}

class PushSubscriptionDto {
  @IsUrl({ require_tld: false })
  endpoint: string;

  @ValidateNested()
  @Type(() => PushSubscriptionKeysDto)
  keys: PushSubscriptionKeysDto;
}

class RemovePushSubscriptionDto {
  @IsUrl({ require_tld: false })
  endpoint: string;
}

@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
  ) {}

  @Post('push-subscriptions')
  async savePushSubscription(
    @Req() req: RequestWithUser,
    @Body() body: PushSubscriptionDto,
  ) {
    const subscription =
      await this.notificationsService.savePushSubscription(
        req.user.userId,
        body,
      );

    return { success: true, data: subscription };
  }

  @Delete('push-subscriptions')
  async removePushSubscription(
    @Req() req: RequestWithUser,
    @Body() body: RemovePushSubscriptionDto,
  ) {
    const result =
      await this.notificationsService.removePushSubscription(
        req.user.userId,
        body.endpoint,
      );

    return { success: true, data: result };
  }

  // GET /notifications
  @Get()
  async getNotifications(
    @Req() req: RequestWithUser,
    @Query('unreadOnly') unreadOnly?: string,
    @Query('before') beforeCreatedAt?: string,
    @Query('beforeId') beforeId?: string,
  ) {
    const page = await this.notificationsService.getNotifications(
      req.user.userId,
      unreadOnly === 'true',
      beforeCreatedAt,
      beforeId,
    );

    return {
      success: true,
      data: page.notifications,
      unreadCount: page.unreadCount,
      nextCursor: page.nextCursor,
    };
  }

  // GET /notifications/unread-count
  @Get('unread-count')
  async getUnreadCount(
    @Req() req: RequestWithUser,
  ) {
    const result =
      await this.notificationsService.getUnreadCount(
        req.user.userId,
      );

    return {
      success: true,
      data: result,
    };
  }

  // PATCH /notifications/read-all
  // Keep this BEFORE /:id/read
  @Patch('read-all')
  async markAllAsRead(
    @Req() req: RequestWithUser,
  ) {
    const result =
      await this.notificationsService.markAllAsRead(
        req.user.userId,
      );

    return {
      success: true,
      data: result,
    };
  }

  // PATCH /notifications/:id/read
  @Patch(':id/read')
  async markAsRead(
    @Req() req: RequestWithUser,
    @Param('id') id: string,
  ) {
    const notification =
      await this.notificationsService.markAsRead(
        req.user.userId,
        id,
      );

    return {
      success: true,
      data: notification,
    };
  }

  // DELETE /notifications/:id
  @Delete(':id')
  async deleteNotification(
    @Req() req: RequestWithUser,
    @Param('id') id: string,
  ) {
    const result =
      await this.notificationsService.deleteNotification(
        req.user.userId,
        id,
      );

    return {
      success: true,
      data: result,
    };
  }

  @Delete()
  async deleteAllNotifications(
    @Req() req: RequestWithUser,
  ) {
    const result =
      await this.notificationsService.deleteAllNotifications(
        req.user.userId,
      );

    return {
      success: true,
      data: result,
    };
  }
}