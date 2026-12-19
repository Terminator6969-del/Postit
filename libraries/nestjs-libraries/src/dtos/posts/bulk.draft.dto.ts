import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsISO8601,
  IsNotEmpty,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class BulkDraftRowDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(3000)
  content: string;

  @IsISO8601()
  date: string;
}

export class BulkDraftsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => BulkDraftRowDto)
  posts: BulkDraftRowDto[];

  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  channelIds: string[];
}
