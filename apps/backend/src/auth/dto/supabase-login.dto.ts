import { IsString, MinLength } from 'class-validator';

export class SupabaseLoginDto {
  @IsString()
  @MinLength(1)
  accessToken!: string;
}
