import { IsObject } from 'class-validator';

export class UpdateCloneAvatarDto {
  @IsObject()
  appearance!: Record<string, unknown>;
}
