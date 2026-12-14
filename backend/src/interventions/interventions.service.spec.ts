import { Test, TestingModule } from '@nestjs/testing';
import {
  InterventionsService,
  MAX_UPCOMING_INTERVENTIONS,
} from './interventions.service';
import { PrismaService } from 'prisma/prisma.service';
import { Prisma } from 'src/generated/prisma/client';
import { AddressesService } from 'src/addresses/addresses.service';
import {
  BadRequestException,
  NotFoundException,
  UnprocessableEntityException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { BikesService } from 'src/bikes/bikes.service';
import { UsersService } from 'src/users/users.service';

const MONDAY_MORNING = [{ dayOfWeek: 1, startMinute: 540, endMinute: 720 }];
const mechanic = (id: number, periods = MONDAY_MORNING) => ({
  id,
  planningTemplate: { periods },
});
const booking = (mechanicId: number, startsAt: string, endsAt: string) => ({
  mechanicId,
  startsAt: new Date(startsAt),
  endsAt: new Date(endsAt),
});

describe('InterventionsService', () => {
  let service: InterventionsService;
  let prisma: {
    intervention: {
      findMany: jest.Mock;
      create: jest.Mock;
      count: jest.Mock;
      updateMany: jest.Mock;
      findFirst: jest.Mock;
    };
    job: { findUnique: jest.Mock };
  };
  let addressesService: { findActive: jest.Mock };
  let bikesService: { findOne: jest.Mock };
  let usersService: { findSchedulesByRole: jest.Mock };

  beforeEach(async () => {
    prisma = {
      intervention: {
        findMany: jest.fn(),
        create: jest.fn(),
        count: jest.fn(),
        updateMany: jest.fn(),
        findFirst: jest.fn(),
      },
      job: { findUnique: jest.fn() },
    };
    addressesService = { findActive: jest.fn() };
    bikesService = { findOne: jest.fn() };
    usersService = { findSchedulesByRole: jest.fn() };
    jest
      .spyOn(Temporal.Now, 'instant')
      .mockReturnValue(Temporal.Instant.from('2027-03-22T07:00:00Z'));

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InterventionsService,
        { provide: PrismaService, useValue: prisma },
        { provide: AddressesService, useValue: addressesService },
        { provide: BikesService, useValue: bikesService },
        { provide: UsersService, useValue: usersService },
      ],
    }).compile();

    service = module.get<InterventionsService>(InterventionsService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAvailableSlots', () => {
    it('charge les mécaniciens et les interventions non annulées à venir', async () => {
      usersService.findSchedulesByRole.mockResolvedValue([]);
      prisma.intervention.findMany.mockResolvedValue([]);

      await expect(service.findAvailableSlots()).resolves.toEqual([]);

      expect(usersService.findSchedulesByRole).toHaveBeenCalledWith('mechanic');
      expect(prisma.intervention.findMany).toHaveBeenCalledWith({
        where: {
          cancelledOn: null,
          endsAt: { gt: new Date('2027-03-22T07:00:00Z') },
        },
        select: { mechanicId: true, startsAt: true, endsAt: true },
      });
    });

    it('un mécanicien sans modèle ne propose aucun créneau', async () => {
      usersService.findSchedulesByRole.mockResolvedValue([
        { id: 2, planningTemplate: null },
      ]);
      prisma.intervention.findMany.mockResolvedValue([]);

      await expect(service.findAvailableSlots()).resolves.toEqual([]);
    });

    it('fusionne, dédoublonne et trie les créneaux libres de tous les mécaniciens', async () => {
      usersService.findSchedulesByRole.mockResolvedValue([
        mechanic(2),
        mechanic(3, [{ dayOfWeek: 1, startMinute: 600, endMinute: 780 }]),
      ]);
      prisma.intervention.findMany.mockResolvedValue([
        booking(2, '2027-03-22T08:00:00Z', '2027-03-22T09:00:00Z'),
      ]);

      const result = await service.findAvailableSlots();

      expect(result).toHaveLength(19);
      expect(result.slice(0, 3)).toEqual([
        { startsAt: '2027-03-22T09:00:00Z', endsAt: '2027-03-22T10:00:00Z' },
        { startsAt: '2027-03-22T10:00:00Z', endsAt: '2027-03-22T11:00:00Z' },
        { startsAt: '2027-03-22T11:00:00Z', endsAt: '2027-03-22T12:00:00Z' },
      ]);
    });
  });

  describe('findAll', () => {
    it('filtre sur le propriétaire du vélo et exclut les interventions supprimées', async () => {
      prisma.intervention.findMany.mockResolvedValue([]);

      await service.findAll(1);

      expect(prisma.intervention.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { deletedOn: null, bike: { userId: 1 } },
          orderBy: { startsAt: 'desc' },
        }),
      );
    });
  });

  describe('create', () => {
    const USER_ID = 1;
    const dto = { bikeId: 3, jobId: 4, startsAt: '2027-03-22T08:00:00Z' };
    const price = new Prisma.Decimal('50');

    beforeEach(() => {
      bikesService.findOne.mockResolvedValue({ id: 3 });
      prisma.job.findUnique.mockResolvedValue({ id: 4, price });
      addressesService.findActive.mockResolvedValue({ id: 5 });
      usersService.findSchedulesByRole.mockResolvedValue([mechanic(2)]);
      prisma.intervention.findMany.mockResolvedValue([]);
      prisma.intervention.create.mockResolvedValue({
        id: 10,
        status: 'pending',
      });
      prisma.intervention.count.mockResolvedValue(0);
    });

    it('refuse hors grille sans interroger la db', async () => {
      await expect(
        service.create(USER_ID, { ...dto, startsAt: '2027-03-22T08:30:00Z' }),
      ).rejects.toThrow(BadRequestException);

      expect(bikesService.findOne).not.toHaveBeenCalled();
      expect(prisma.intervention.create).not.toHaveBeenCalled();
    });

    it('refuse un créneau à moins de 60 minutes', async () => {
      jest
        .spyOn(Temporal.Now, 'instant')
        .mockReturnValue(Temporal.Instant.from('2027-03-22T07:01:00Z'));

      await expect(service.create(USER_ID, dto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it("vérifie le vélo via bikesService avec l'id de l'user", async () => {
      await service.create(USER_ID, dto);

      expect(bikesService.findOne).toHaveBeenCalledWith(USER_ID, 3);
    });

    it("propage l'erreur si le vélo est introuvable sans rien créer", async () => {
      const notFound = new Error('P2025');
      bikesService.findOne.mockRejectedValue(notFound);

      await expect(service.create(USER_ID, dto)).rejects.toBe(notFound);
      expect(prisma.intervention.create).not.toHaveBeenCalled();
    });

    it('prestation introuvable -> 404', async () => {
      prisma.job.findUnique.mockResolvedValue(null);

      await expect(service.create(USER_ID, dto)).rejects.toThrow(
        new NotFoundException('Prestation introuvable'),
      );
      expect(prisma.intervention.create).not.toHaveBeenCalled();
    });

    it('user sans adresse active -> 422', async () => {
      addressesService.findActive.mockResolvedValue(null);

      await expect(service.create(USER_ID, dto)).rejects.toThrow(
        UnprocessableEntityException,
      );
      expect(addressesService.findActive).toHaveBeenCalledWith(USER_ID);
      expect(prisma.intervention.create).not.toHaveBeenCalled();
    });

    it("crée l'intervention et son paiement au prix de la prestation", async () => {
      const result = await service.create(USER_ID, dto);

      expect(prisma.intervention.create).toHaveBeenCalledWith({
        data: {
          startsAt: new Date('2027-03-22T08:00:00Z'),
          endsAt: new Date('2027-03-22T09:00:00Z'),
          bikeId: 3,
          jobId: 4,
          addressId: 5,
          mechanicId: 2,
          payment: { create: { amount: price } },
        },
        select: { id: true, status: true },
      });
      expect(result).toEqual({
        id: 10,
        status: 'pending',
        startsAt: '2027-03-22T08:00:00Z',
        endsAt: '2027-03-22T09:00:00Z',
      });
    });

    it('créneau pris chez tous les mécaniciens -> 409 sans rien créer', async () => {
      prisma.intervention.findMany.mockResolvedValue([
        booking(2, '2027-03-22T08:00:00Z', '2027-03-22T09:00:00Z'),
      ]);

      await expect(service.create(USER_ID, dto)).rejects.toThrow(
        ConflictException,
      );
      expect(bikesService.findOne).not.toHaveBeenCalled();
      expect(prisma.intervention.create).not.toHaveBeenCalled();
    });

    it('affecte le premier mécanicien libre sur le créneau', async () => {
      usersService.findSchedulesByRole.mockResolvedValue([
        mechanic(2),
        mechanic(3),
      ]);
      prisma.intervention.findMany.mockResolvedValue([
        booking(2, '2027-03-22T08:00:00Z', '2027-03-22T09:00:00Z'),
      ]);

      await service.create(USER_ID, dto);

      expect(prisma.intervention.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ mechanicId: 3 }),
        }),
      );
    });

    it("compte les interventions à venir non annulées et non supprimées de l'user", async () => {
      await service.create(USER_ID, dto);

      expect(prisma.intervention.count).toHaveBeenCalledWith({
        where: {
          bike: { userId: USER_ID },
          cancelledOn: null,
          deletedOn: null,
          endsAt: { gt: new Date('2027-03-22T07:00:00Z') },
        },
      });
    });

    it('limite atteinte -> 403 sans rien créer', async () => {
      prisma.intervention.count.mockResolvedValue(MAX_UPCOMING_INTERVENTIONS);

      await expect(service.create(USER_ID, dto)).rejects.toThrow(
        ForbiddenException,
      );
      expect(prisma.intervention.create).not.toHaveBeenCalled();
    });

    it('juste sous la limite -> crée', async () => {
      prisma.intervention.count.mockResolvedValue(
        MAX_UPCOMING_INTERVENTIONS - 1,
      );

      await service.create(USER_ID, dto);

      expect(prisma.intervention.create).toHaveBeenCalled();
    });
  });

  describe('cancel', () => {
    const USER_ID = 1;

    it('annule en une requête conditionnelle: propriétaire, en attente, au moins 60 minutes avant', async () => {
      prisma.intervention.updateMany.mockResolvedValue({ count: 1 });

      await expect(service.cancel(USER_ID, 10)).resolves.toBeUndefined();

      expect(prisma.intervention.updateMany).toHaveBeenCalledWith({
        where: {
          id: 10,
          bike: { userId: USER_ID },
          deletedOn: null,
          status: 'pending',
          startsAt: { gte: new Date('2027-03-22T08:00:00Z') },
        },
        data: {
          status: 'cancelled',
          cancelledOn: new Date('2027-03-22T07:00:00Z'),
        },
      });
      expect(prisma.intervention.findFirst).not.toHaveBeenCalled();
    });

    it("intervention inexistante ou d'un autre user -> 404", async () => {
      prisma.intervention.updateMany.mockResolvedValue({ count: 0 });
      prisma.intervention.findFirst.mockResolvedValue(null);

      await expect(service.cancel(USER_ID, 10)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('intervention existante mais non annulable -> 409', async () => {
      prisma.intervention.updateMany.mockResolvedValue({ count: 0 });
      prisma.intervention.findFirst.mockResolvedValue({ id: 10 });

      await expect(service.cancel(USER_ID, 10)).rejects.toThrow(
        ConflictException,
      );
    });
  });
});
