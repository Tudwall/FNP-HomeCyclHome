import { IsInt, IsPositive, ValidateIf } from 'class-validator';

export class AssignZoneDto {
  @ValidateIf((_, value) => value !== null)
  @IsInt()
  @IsPositive()
  zoneId: number | null;
}
