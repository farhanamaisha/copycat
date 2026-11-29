import {
  Controller,
  Get,
  Post,
  Delete,
  Patch,
  Param,
  Body,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ClowderMemberRole } from '@prisma/client';
import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { Request } from 'express';
import { ClowdersService } from './clowders.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

interface AuthenticatedRequest extends Request {
  user: {
    userId: string;
    email: string;
  };
}

class CreateClowderDto {
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  avatarUrl?: string;
}

class UpdateClowderDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  avatarUrl?: string | null;
}

class UpdateClowderMemberRoleDto {
  @IsIn([
    ClowderMemberRole.ADMIN,
    ClowderMemberRole.MODERATOR,
    ClowderMemberRole.MEMBER,
  ])
  role: ClowderMemberRole;
}

@Controller('clowders')
@UseGuards(JwtAuthGuard)
export class ClowdersController {
  constructor(private readonly clowdersService: ClowdersService) {}

  @Get('me')
  getMyClowders(@Req() req: AuthenticatedRequest) {
    return this.clowdersService.getMyClowders(req.user.userId);
  }

  @Get('user/:userId')
  getUserClowders(@Param('userId') userId: string) {
    return this.clowdersService.getUserClowders(userId);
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

  @Get(':slug/members')
  getClowderMembers(@Param('slug') slug: string) {
    return this.clowdersService.getClowderMembers(slug);
  }

  @Get(':slug')
  getClowder(
    @Param('slug') slug: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.clowdersService.getClowder(slug, req.user.userId);
  }

  @Patch(':slug')
  updateClowder(
    @Param('slug') slug: string,
    @Req() req: AuthenticatedRequest,
    @Body() body: UpdateClowderDto,
  ) {
    return this.clowdersService.updateClowder(req.user.userId, slug, body);
  }

  @Patch(':slug/members/:userId/role')
  updateMemberRole(
    @Param('slug') slug: string,
    @Param('userId') userId: string,
    @Req() req: AuthenticatedRequest,
    @Body() body: UpdateClowderMemberRoleDto,
  ) {
    return this.clowdersService.updateMemberRole(
      req.user.userId,
      slug,
      userId,
      body.role,
    );
  }

  @Delete(':slug/members/:userId')
  removeMember(
    @Param('slug') slug: string,
    @Param('userId') userId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.clowdersService.removeMember(req.user.userId, slug, userId);
  }

  @Post()
  createClowder(
    @Req() req: AuthenticatedRequest,
    @Body() body: CreateClowderDto,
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