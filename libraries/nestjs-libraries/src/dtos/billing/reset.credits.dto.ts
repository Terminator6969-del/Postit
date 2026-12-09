import { IsIn, IsString } from 'class-validator';

export class ResetCreditsDto {
  @IsString()
  @IsIn(['ai_images', 'ai_videos', 'ai_text', 'clipping_minutes'])
  type: string;
}
