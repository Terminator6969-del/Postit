import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export const FIRST_MONTH_GOALS = [
  'sales',
  'audience',
  'launch',
  'consistency',
] as const;
export type FirstMonthGoal = (typeof FIRST_MONTH_GOALS)[number];

export class FirstMonthPlanRequestDto {
  @IsIn(FIRST_MONTH_GOALS)
  goal: FirstMonthGoal;

  @IsString()
  @IsNotEmpty()
  @MaxLength(1200)
  focus: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  extra?: string;

  @IsInt()
  @Min(2)
  @Max(5)
  postsPerWeek: number;

  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  channelIds: string[];
}

export class FirstMonthPlanPostDto {
  @IsInt()
  @Min(1)
  @Max(4)
  week: number;

  @IsInt()
  @Min(0)
  @Max(6)
  day: number;

  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  time: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  title: string;

  @IsString()
  @MinLength(10)
  @MaxLength(3000)
  content: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  imageIdea?: string;

  // Optional exact publish time supplied by the browser when creating drafts.
  @IsOptional()
  @IsString()
  date?: string;
}

export class FirstMonthDraftsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => FirstMonthPlanPostDto)
  posts: FirstMonthPlanPostDto[];

  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  channelIds: string[];

  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  startDate: string;
}
