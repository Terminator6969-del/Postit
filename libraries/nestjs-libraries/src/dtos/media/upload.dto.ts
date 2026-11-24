// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import {
  IsBoolean,
  IsDefined,
  IsOptional,
  IsString,
  Validate,
} from 'class-validator';
import { ValidUrlExtension } from '@postitza/helpers/utils/valid.url.path';
import { IsSafeWebhookUrl } from '@postitza/nestjs-libraries/dtos/webhooks/webhook.url.validator';

export class UploadDto {
  @IsString()
  @IsDefined()
  @Validate(ValidUrlExtension)
  @IsSafeWebhookUrl({
    message:
      'URL must be a public HTTPS URL and cannot point to internal network addresses',
  })
  url: string;

  @IsOptional()
  @IsBoolean()
  adjust?: boolean;
}
