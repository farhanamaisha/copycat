import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  Header,
  Patch,
  Post,
  Req,
  Param,
  Body,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UsersService } from './users.service';

type RequestWithUser = {
  user: {
    userId: string;
  };
};

@Controller('users')
export class UsersController {
  constructor(private usersService: UsersService) {}

  @Get('me')
  @UseGuards(JwtAuthGuard)
  getMe(@Req() req: RequestWithUser) {
    return this.usersService.findById(req.user.userId);
  }

  @Get('suggested')
  @UseGuards(JwtAuthGuard)
  getSuggested(@Req() req: RequestWithUser) {
    return this.usersService.getSuggestedUsers(req.user.userId);
  }

  @Get(':userId/avatar')
  @Header('Cache-Control', 'public, max-age=31536000, immutable')
  async getAvatar(@Param('userId') userId: string): Promise<StreamableFile> {
    const avatar = await this.usersService.getAvatar(userId);
    return new StreamableFile(avatar.data, {
      type: avatar.mimeType,
      disposition: 'inline',
    });
  }

  @Get(':username')
  getByUsername(@Param('username') username: string) {
    return this.usersService.findByUsername(username);
  }

  @Get(':userId/followers')
  getFollowers(@Param('userId') userId: string) {
    return this.usersService.getFollowers(userId);
  }

  @Get(':userId/following')
  getFollowing(@Param('userId') userId: string) {
    return this.usersService.getFollowing(userId);
  }

  @Post('me/avatar')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 512 * 1024 } }),
  )
  uploadAvatar(
    @Req() req: RequestWithUser,
    @UploadedFile()
    file: { buffer: Buffer; mimetype: string } | undefined,
  ) {
    if (!file) {
      throw new BadRequestException('Choose an image to upload.');
    }
    return this.usersService.uploadAvatar(
      req.user.userId,
      file.buffer,
      file.mimetype,
    );
  }

  @Delete('me/avatar')
  @UseGuards(JwtAuthGuard)
  removeAvatar(@Req() req: RequestWithUser) {
    return this.usersService.removeAvatar(req.user.userId);
  }

  @Patch('me')
  @UseGuards(JwtAuthGuard)
  updateProfile(
    @Req() req: RequestWithUser,
    @Body()
    data: {
      displayName?: string;
      bio?: string;
      avatarUrl?: string;
      username?: string;
    },
  ) {
    return this.usersService.updateProfile(req.user.userId, data);
  }
}
