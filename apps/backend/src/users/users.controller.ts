
import {
  Controller,
  Get,
  Patch,
  Req,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';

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
