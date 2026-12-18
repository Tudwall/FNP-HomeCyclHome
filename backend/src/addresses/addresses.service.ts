import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from 'prisma/prisma.service';
import { ReplaceAddressDto } from './dto/replace-address.dto';
import { GeocodingService } from 'src/geocoding/geocoding.service';

const addressSelect = {
  id: true,
  number: true,
  street: true,
  postalCode: true,
  locality: true,
  country: true,
} as const;

@Injectable()
export class AddressesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly geocoding: GeocodingService,
  ) {}

  findActive(userId: number) {
    return this.prisma.address.findFirst({
      where: { userId, deletedOn: null },
      select: addressSelect,
    });
  }

  async replace(userId: number, dto: ReplaceAddressDto) {
    const coordinates = await this.geocoding.geocode(dto);
    if (!coordinates) {
      throw new BadRequestException('Adresse introuvable');
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.address.updateMany({
        where: { userId, deletedOn: null },
        data: { deletedOn: new Date() },
      });
      const address = await tx.address.create({
        data: { ...dto, userId },
        select: addressSelect,
      });
      await tx.$executeRaw`
      UPDATE full_address SET location = ST_SetSRID(ST_MakePoint(${coordinates.longitude}::float8, ${coordinates.latitude}::float8), 4326) WHERE id = ${address.id}`;
      return address;
    });
  }
}
