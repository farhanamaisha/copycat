import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ChallengeCategory } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  MAX_CHALLENGE_ANSWER_LENGTH,
} from './challenge.constants';
import { ClowderChallengesService } from './clowder-challenges.service';

class SubmitChallengeDto {
  @IsString()
  @MaxLength(MAX_CHALLENGE_ANSWER_LENGTH)
  content: string;

  @IsOptional()
  @IsIn(['HUMAN', 'CLONE'])
  source?: 'HUMAN' | 'CLONE';

  @IsOptional()
  @IsString()
  cloneDraftId?: string;
}

class ChallengeReactionDto {
  @IsString()
  @IsIn(['❤️', '🔥', '😂', '👏', '🐱'])
  type: string;
}

class UpdateDailyChallengeDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  title?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsIn([
    'CREATIVE',
    'BRAIN_TEASER',
    'OPINION',
    'HELPING',
    'TRIVIA',
    'CLONE_CHALLENGE',
  ])
  category?: ChallengeCategory;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  requiredWords?: string[];
}

@Controller('clowders/:slug/challenges')
@UseGuards(JwtAuthGuard)
export class ClowderChallengesController {
  constructor(
    private readonly challengesService: ClowderChallengesService,
  ) {}

  @Get('today')
  getToday(
    @Param('slug') slug: string,
    @Req() req: { user: { userId: string } },
  ) {
    return this.challengesService.getToday(slug, req.user.userId);
  }

  @Patch('today')
  updateToday(
    @Param('slug') slug: string,
    @Req() req: { user: { userId: string } },
    @Body() body: UpdateDailyChallengeDto,
  ) {
    return this.challengesService.updateToday(
      slug,
      req.user.userId,
      body,
    );
  }

  @Get('history')
  getHistory(
    @Param('slug') slug: string,
    @Req() req: { user: { userId: string } },
  ) {
    return this.challengesService.getHistory(slug, req.user.userId);
  }

  @Get('leaderboard')
  getLeaderboard(
    @Param('slug') slug: string,
    @Req() req: { user: { userId: string } },
    @Query('period') period?: string,
  ) {
    if (period && period !== 'weekly' && period !== 'all-time') {
      throw new BadRequestException(
        'Leaderboard period must be weekly or all-time.',
      );
    }

    return this.challengesService.getLeaderboard(
      slug,
      req.user.userId,
      period === 'weekly' ? 'weekly' : 'all-time',
    );
  }

  @Put(':challengeId/submission')
  submitAnswer(
    @Param('slug') slug: string,
    @Param('challengeId') challengeId: string,
    @Req() req: { user: { userId: string } },
    @Body() body: SubmitChallengeDto,
  ) {
    return this.challengesService.submitAnswer(
      slug,
      challengeId,
      req.user.userId,
      body,
    );
  }

  @Post(':challengeId/clone-draft')
  generateCloneDraft(
    @Param('slug') slug: string,
    @Param('challengeId') challengeId: string,
    @Req() req: { user: { userId: string } },
  ) {
    return this.challengesService.generateCloneDraft(
      slug,
      challengeId,
      req.user.userId,
    );
  }

  @Post(':challengeId/submissions/:submissionId/helpful')
  toggleHelpful(
    @Param('slug') slug: string,
    @Param('challengeId') challengeId: string,
    @Param('submissionId') submissionId: string,
    @Req() req: { user: { userId: string } },
  ) {
    return this.challengesService.toggleHelpful(
      slug,
      challengeId,
      submissionId,
      req.user.userId,
    );
  }

  @Post(':challengeId/submissions/:submissionId/reaction')
  toggleReaction(
    @Param('slug') slug: string,
    @Param('challengeId') challengeId: string,
    @Param('submissionId') submissionId: string,
    @Req() req: { user: { userId: string } },
    @Body() body: ChallengeReactionDto,
  ) {
    return this.challengesService.toggleReaction(
      slug,
      challengeId,
      submissionId,
      req.user.userId,
      body.type,
    );
  }
}
