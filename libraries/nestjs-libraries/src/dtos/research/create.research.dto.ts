// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { IsIn, IsOptional, IsString, Length, MaxLength } from 'class-validator';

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
