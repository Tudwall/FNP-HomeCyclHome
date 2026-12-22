import { Test, TestingModule } from '@nestjs/testing';
import { ZonesService } from './zones.service';
import { ZoneDto } from './dto/zone.dto';
import { PrismaService } from 'prisma/prisma.service';
import { UsersService } from 'src/users/users.service';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Polygon } from './geojson';

const BOUNDARY: Polygon = {
  type: 'Polygon',
  coordinates: [
    [
      [-0.4, 43.28],
      [-0.33, 43.28],
      [-0.33, 43.32],
      [-0.4, 43.28],
    ],
  ],
};

const DTO: ZoneDto = { label: 'Pau centre', boundary: BOUNDARY };
const ZONE = { id: 1, ...DTO };
const GEOJSON = JSON.stringify(BOUNDARY);

describe('ZonesService', () => {
  let service: ZonesService;
  let prisma: {
    $queryRaw: jest.Mock;
    zone: { findUnique: jest.Mock; delete: jest.Mock };
  };
  let usersService: { countActiveByZone: jest.Mock };

  beforeEach(async () => {
    prisma = {
      $queryRaw: jest.fn(),
      zone: { findUnique: jest.fn(), delete: jest.fn() },
    };
    usersService = {
      countActiveByZone: jest.fn().mockResolvedValue(0),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ZonesService,
        { provide: PrismaService, useValue: prisma },
        { provide: UsersService, useValue: usersService },
      ],
    }).compile();

    service = module.get<ZonesService>(ZonesService);
  });

  it('findAll renvoie les zones lues en SQL', async () => {
    prisma.$queryRaw.mockResolvedValue([ZONE]);

    await expect(service.findAll()).resolves.toEqual([ZONE]);
  });

  describe('create', () => {
    it('vérifie le contour et le nom puis insère', async () => {
      prisma.$queryRaw
        .mockResolvedValueOnce([{ valid: true }])
        .mockResolvedValueOnce([ZONE]);
      prisma.zone.findUnique.mockResolvedValue(null);

      await expect(service.create(DTO)).resolves.toBe(ZONE);

      expect(prisma.zone.findUnique).toHaveBeenCalledWith({
        where: { label: 'Pau centre' },
        select: { id: true },
      });
      expect(prisma.$queryRaw).toHaveBeenLastCalledWith(
        expect.anything(),
        'Pau centre',
        GEOJSON,
      );
    });

    it('contour invalide -> 400 sans insertion', async () => {
      prisma.$queryRaw.mockResolvedValueOnce([{ valid: false }]);

      await expect(service.create(DTO)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    });

    it('nom déjà pris -> 409 sans insertion', async () => {
      prisma.$queryRaw.mockResolvedValueOnce([{ valid: true }]);
      prisma.zone.findUnique.mockResolvedValue({ id: 2 });

      await expect(service.create(DTO)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    });
  });
  describe('update', () => {
    it('accepte de garder son propre nom et renvoie la zone modifiée', async () => {
      prisma.$queryRaw
        .mockResolvedValueOnce([{ valid: true }])
        .mockResolvedValueOnce([ZONE]);
      prisma.zone.findUnique.mockResolvedValue({ id: 1 });

      await expect(service.update(1, DTO)).resolves.toBe(ZONE);

      expect(prisma.$queryRaw).toHaveBeenLastCalledWith(
        expect.anything(),
        'Pau centre',
        GEOJSON,
        1,
      );
    });

    it('zone inexistante -> 404', async () => {
      prisma.$queryRaw
        .mockResolvedValueOnce([{ valid: true }])
        .mockResolvedValueOnce([]);
      prisma.zone.findUnique.mockResolvedValue(null);

      await expect(service.update(99, DTO)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('remove', () => {
    it('supprime une zone affectée à aucun technicien actif', async () => {
      await service.remove(3);

      expect(usersService.countActiveByZone).toHaveBeenCalledWith(3);
      expect(prisma.zone.delete).toHaveBeenCalledWith({ where: { id: 3 } });
    });

    it('zone affectée -> 409 sans suppression', async () => {
      usersService.countActiveByZone.mockResolvedValue(2);

      await expect(service.remove(3)).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.zone.delete).not.toHaveBeenCalled();
    });
  });
});
