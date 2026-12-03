import { IsInt, IsISO8601, IsPositive } from 'class-validator';

export class CreateInterventionDto {
  @IsInt()
  @IsPositive()
  bikeId: number;

  @IsInt()
  @IsPositive()
  jobId: number;

  @IsISO8601()
  startsAt: string;
}
