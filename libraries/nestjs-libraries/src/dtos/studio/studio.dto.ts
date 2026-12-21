// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Length,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class StudioMediaDto {
  @IsString()
  @Length(1, 120)
  mediaId: string;
}

export class StudioSegmentDto {
  @IsString()
  @Length(1, 80)
  id: string;

  @IsString()
  @Length(0, 1200)
  text: string;

  @IsNumber()
  start: number;

  @IsNumber()
  end: number;

  @IsBoolean()
  cut: boolean;
}

export class StudioStyleDto {
  @IsOptional()
  @IsString()
  color?: string;

  @IsOptional()
  @IsNumber()
  fontSize?: number;

  @IsOptional()
  @IsBoolean()
  uppercase?: boolean;

  @IsOptional()
  @IsIn(['top', 'middle', 'bottom'])
  position?: 'top' | 'middle' | 'bottom';
}

export class RenderStudioDto {
  @IsString()
  @Length(1, 120)
  mediaId: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(60)
  @ValidateNested({ each: true })
  @Type(() => StudioSegmentDto)
  segments: StudioSegmentDto[];

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => StudioStyleDto)
  style?: StudioStyleDto;
}

export class StudioDraftDto {
  @IsString()
  @Length(1, 120)
  mediaId: string;

  @IsString()
  @Length(1, 5000)
  caption: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @IsString({ each: true })
  integrationIds: string[];

  @IsDateString()
  date: string;
}
