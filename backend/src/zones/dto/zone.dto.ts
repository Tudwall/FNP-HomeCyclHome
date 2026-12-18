import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength, ValidateBy } from 'class-validator';
import { trim } from 'src/common/transforms/trim';
import { isPolygon, type Polygon } from '../geojson';

export class ZoneDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  label: string;

  @ValidateBy({
    name: 'isPolygon',
    validator: {
      validate: isPolygon,
      defaultMessage: () => 'boundary doit être un polygone GeoJSON fermé',
    },
  })
  boundary: Polygon;
}
