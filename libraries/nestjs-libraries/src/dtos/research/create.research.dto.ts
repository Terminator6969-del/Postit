// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import {
  IsBoolean,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  Length,
  MaxLength,
} from 'class-validator';

export type ResearchScriptTone = 'punchy' | 'warm' | 'expert';

export class CreateResearchDto {
  @IsString()
  @Length(2, 500)
  @MaxLength(500)
  input: string;
}

export class CreateResearchScriptDto {
  @IsString()
  @Length(6, 64)
  outlierId: string;

  @IsOptional()
  @IsIn(['punchy', 'warm', 'expert'])
  tone?: ResearchScriptTone;
}

export class AnalyzeResearchVideoDto {
  @IsOptional()
  @IsString()
  @MaxLength(30000)
  transcript?: string;
}

export class CreateVideoScriptDto {
  @IsOptional()
  @IsIn(['punchy', 'warm', 'expert'])
  tone?: ResearchScriptTone;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  context?: string;
}

export class AddResearchVideoDto {
  @IsString()
  @Length(5, 500)
  url: string;

  @IsOptional()
  @IsString()
  @Length(2, 60)
  creatorHandle?: string;
}

export class SetResearchVideoVaultDto {
  @IsBoolean()
  inVault: boolean;
}

export class SaveVideoFilterDto {
  @IsString()
  @Length(1, 48)
  name: string;

  @IsObject()
  filters: Record<string, unknown>;
}

export class TrackChannelDto {
  @IsBoolean()
  tracked: boolean;

  @IsString()
  @Length(1, 32)
  platform: string;

  @IsString()
  @Length(1, 160)
  externalId: string;

  @IsString()
  @Length(1, 160)
  name: string;

  @IsString()
  @Length(5, 500)
  url: string;

  @IsOptional()
  @IsIn(['south_africa', 'africa', 'worldwide'])
  region?: 'south_africa' | 'africa' | 'worldwide';
}

export class GenerateHooksDto {
  @IsOptional()
  @IsString()
  @Length(2, 300)
  topic?: string;
}
