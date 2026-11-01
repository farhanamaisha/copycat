import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { ClowdersService } from './clowders.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

interface AuthenticatedRequest extends Request {
  user: {
    userId: string;
    email: string;
  };
}

@Controller('clowders')
@UseGuards(JwtAuthGuard)
export class ClowdersController {
  constructor(private readonly clowdersService: ClowdersService) {}

  @Get('me')
  getMyClowders(@Req() req: AuthenticatedRequest) {
    return this.clowdersService.getMyClowders(req.user.userId);
  }

  @Get('suggested')
  getSuggestedClowders(@Req() req: AuthenticatedRequest) {
    return this.clowdersService.getSuggestedClowders(req.user.userId);
  }

  @Get('search')
  searchClowders(
    @Query('q') query: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.clowdersService.searchClowders(
      query || '',
      req.user.userId,
    );
  }

  @Get(':slug')
  getClowder(@Param('slug') slug: string) {
    return this.clowdersService.getClowder(slug);
  }

  @Post()
  createClowder(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      name: string;
      description?: string;
      avatarUrl?: string;
    },
  ) {
    return this.clowdersService.createClowder(req.user.userId, body);
  }

  @Post(':id/join')
  joinClowder(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.clowdersService.joinClowder(req.user.userId, id);
  }

  @Delete(':id/leave')
  leaveClowder(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.clowdersService.leaveClowder(req.user.userId, id);
  }
}