import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'prisma/prisma.service';
import { ZoneDto } from './dto/zone.dto';
import type { Polygon } from './geojson';
import { UsersService } from 'src/users/users.service';

export interface Zone {
  id: number;
  label: string;
  boundary: Polygon;
}

@Injectable()
export class ZonesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly usersService: UsersService,
  ) {}

  findAll() {
    return this.prisma.$queryRaw<Zone[]>`
        SELECT id, label, ST_AsGeoJSON(boundary)::json AS boundary
        FROM zone
        ORDER BY label`;
  }

  async create(dto: ZoneDto) {
    const geojson = JSON.stringify(dto.boundary);
    await this.assertWritable(dto.label, geojson);
    const [zone] = await this.prisma.$queryRaw<Zone[]>`
    INSERT INTO zone (label, boundary)
    VALUES (${dto.label}, ST_SetSRID(ST_GeomFromGeoJSON(${geojson}::text), 4326)) RETURNING id, label, ST_AsGeoJSON(boundary)::json AS boundary`;
    return zone;
  }

  async update(id: number, dto: ZoneDto) {
    const geojson = JSON.stringify(dto.boundary);
    await this.assertWritable(dto.label, geojson, id);
    const [zone] = await this.prisma.$queryRaw<Zone[]>`
        UPDATE zone
        SET label = ${dto.label},
            boundary = ST_SetSRID(ST_GeomFromGeoJSON(${geojson}::text), 4326),
            updated_on = now()
        WHERE id = ${id}               
        RETURNING id, label, ST_AsGeoJSON(boundary)::json AS boundary`;
    if (!zone) {
      throw new NotFoundException('Zone introuvable');
    }
    return zone;
  }

  async remove(id: number) {
    if ((await this.usersService.countActiveByZone(id)) > 0) {
      throw new ConflictException(
        'Cette zone est affectée à des techniciens: retirez-la-leur avant de la supprimer',
      );
    }
    await this.prisma.zone.delete({ where: { id } });
  }

  private async assertWritable(label: string, geojson: string, id?: number) {
    const [{ valid }] = await this.prisma.$queryRaw<{ valid: boolean }[]>`
    SELECT ST_IsValid(ST_GeomFromGeoJSON(${geojson}::text)) AS valid`;
    if (!valid) {
      throw new BadRequestException(
        'Zone invalide: le contour ne doit pas se croiser',
      );
    }
    const existing = await this.prisma.zone.findUnique({
      where: { label },
      select: { id: true },
    });
    if (existing && existing.id !== id) {
      throw new ConflictException('Une zone porte déjà ce nom');
    }
  }
}
