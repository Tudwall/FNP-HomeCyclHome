import { Test, TestingModule } from '@nestjs/testing';
import { AddressesService } from './addresses.service';
import { PrismaService } from 'prisma/prisma.service';
import { GeocodingService } from 'src/geocoding/geocoding.service';
import { BadRequestException } from '@nestjs/common';

const publicSelect = {
  id: true,
  number: true,
  street: true,
  postalCode: true,
  locality: true,
  country: true,
};

describe('AddressesService', () => {
  let service: AddressesService;
  let prisma: {
    address: {
      findFirst: jest.Mock;
      updateMany: jest.Mock;
      create: jest.Mock;
    };
    $transaction: jest.Mock;
    $executeRaw: jest.Mock;
  };
  let geocoding: { geocode: jest.Mock };

  beforeEach(async () => {
    prisma = {
      address: {
        findFirst: jest.fn(),
        updateMany: jest.fn(),
        create: jest.fn(),
      },
      $transaction: jest.fn(),
      $executeRaw: jest.fn(),
    };
    geocoding = {
      geocode: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AddressesService,
        { provide: PrismaService, useValue: prisma },
        { provide: GeocodingService, useValue: geocoding },
      ],
    }).compile();

    service = module.get<AddressesService>(AddressesService);
  });

  describe('findActive', () => {
    it("cherche l'adresse non supprimée du user avec les champs publics", async () => {
      const address = { id: 1 };
      prisma.address.findFirst.mockResolvedValue(address);

      await expect(service.findActive(14)).resolves.toBe(address);
      expect(prisma.address.findFirst).toHaveBeenCalledWith({
        where: { userId: 14, deletedOn: null },
        select: publicSelect,
      });
    });
  });

  describe('replace', () => {
    const dto = {
      street: 'rue des Lilas',
      postalCode: '35000',
      locality: 'Rennes',
    };

    it("géocode, désactive l'ancienne, crée la nouvelle et enregistre son point", async () => {
      const created = { id: 2 };
      geocoding.geocode.mockResolvedValue({
        longitude: -1.68,
        latitude: 48.11,
      });
      prisma.address.create.mockResolvedValue(created);
      prisma.$transaction.mockImplementation(
        (callback: (tx: typeof prisma) => Promise<unknown>) => callback(prisma),
      );

      await expect(service.replace(14, dto)).resolves.toBe(created);

      expect(geocoding.geocode).toHaveBeenCalledWith(dto);
      expect(prisma.address.updateMany).toHaveBeenCalledWith({
        where: { userId: 14, deletedOn: null },
        data: { deletedOn: expect.any(Date) },
      });
      expect(prisma.address.create).toHaveBeenCalledWith({
        data: { ...dto, userId: 14 },
        select: publicSelect,
      });
      expect(prisma.$executeRaw).toHaveBeenCalledWith(
        expect.anything(),
        -1.68,
        48.11,
        2,
      );
    });

    it('adresse introuvable -> 400 sans toucher à la base', async () => {
      geocoding.geocode.mockResolvedValue(null);

      await expect(service.replace(14, dto)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });
});
