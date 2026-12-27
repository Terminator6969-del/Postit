import {
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { VIDEO_EFFECT_TYPES } from '@postitza/nestjs-libraries/media/video.effects';

export class CreateVideoEffectDto {
  @IsIn(VIDEO_EFFECT_TYPES)
  type: (typeof VIDEO_EFFECT_TYPES)[number];

  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  @Max(3600)
  startSeconds: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.5)
  @Max(10)
  durationSeconds?: number;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  text?: string;

  @IsOptional()
  @IsIn(['top', 'lower'])
  position?: 'top' | 'lower';
}
