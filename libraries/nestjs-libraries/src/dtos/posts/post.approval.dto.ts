import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class PostApprovalDecisionDto {
  @IsIn(['approved', 'changes', 'pending'])
  status: 'approved' | 'changes' | 'pending';

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}
