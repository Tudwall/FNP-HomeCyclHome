import { IsInt, IsPositive, ValidateIf } from 'class-validator';

export class AssignPlanningTemplateDto {
  @ValidateIf((_, value) => value !== null)
  @IsInt()
  @IsPositive()
  templateId: number | null;
}
