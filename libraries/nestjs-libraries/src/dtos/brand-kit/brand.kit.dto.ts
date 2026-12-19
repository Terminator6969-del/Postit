import { IsOptional, IsString, MaxLength } from 'class-validator';

export class BrandKitDto {
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  about?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  audience?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  voice?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  offer?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  hashtags?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  avoid?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  visualStyle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  colors?: string;
}
