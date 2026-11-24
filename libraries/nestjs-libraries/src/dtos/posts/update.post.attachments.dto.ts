// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { IsArray, IsDefined, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { MediaDto } from '@postitza/nestjs-libraries/dtos/media/media.dto';

export class UpdatePostAttachmentsDto {
  @IsDefined()
  @IsArray()
  @Type(() => MediaDto)
  @ValidateNested({ each: true })
  attachments: MediaDto[];
}
