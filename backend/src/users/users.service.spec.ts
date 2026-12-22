import { Test, TestingModule } from '@nestjs/testing';
import { UsersService } from './users.service';
import { PrismaService } from 'prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { NotFoundException } from '@nestjs/common';

describe('UsersService', () => {
  let service: UsersService;
  let prisma: {
    appUser: {
      create: jest.Mock;
      findMany: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
      count: jest.Mock;
    };
    bike: {
      updateMany: jest.Mock;
    };
    address: {
      updateMany: jest.Mock;
    };
    $transaction: jest.Mock;
    $executeRaw: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      appUser: {
        create: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
        count: jest.fn(),
      },
      bike: { updateMany: jest.fn() },
      address: { updateMany: jest.fn() },
      $transaction: jest.fn(),
      $executeRaw: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [UsersService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('appelle prisma.appUser.create avec {data} et renvoie le user créé', async () => {
      const dto: CreateUserDto = {
        email: 'a@b.com',
        password: 'hashed',
        firstName: 'Jean',
        lastName: 'Dupont',
      };
      const created = { id: 1, ...dto };
      prisma.appUser.create.mockResolvedValue(created);

      const result = await service.create(dto);

      expect(prisma.appUser.create).toHaveBeenCalledWith({ data: dto });
      expect(result).toBe(created);
    });
  });

  describe('findAll', () => {
    it('renvoie les users non supprimés (deletedOn:null)', async () => {
      const users = [{ id: 1 }, { id: 2 }];
      prisma.appUser.findMany.mockResolvedValue(users);

      const result = await service.findAll();

      expect(prisma.appUser.findMany).toHaveBeenCalledWith({
        where: { deletedOn: null },
        omit: { password: true },
      });
      expect(result).toBe(users);
    });
  });

  describe('findById', () => {
    it('cherche par id en excluant les supprimés et renvoie le user', async () => {
      const user = { id: 1 };
      prisma.appUser.findUnique.mockResolvedValue(user);

      const result = await service.findById(1);

      expect(prisma.appUser.findUnique).toHaveBeenCalledWith({
        where: { id: 1, deletedOn: null },
        omit: { password: true },
      });
      expect(result).toBe(user);
    });

    it('renvoie null quand aucun user ne correspond', async () => {
      prisma.appUser.findUnique.mockResolvedValue(null);

      const result = await service.findById(999);

      expect(result).toBeNull();
    });
  });

  describe('findSessionUser', () => {
    it('cherche par id en excluant les supprimés, avec les libellés de rôles', async () => {
      const user = { id: 1, email: 'a@test.com', userRole: [] };
      prisma.appUser.findUnique.mockResolvedValue(user);

      const result = await service.findSessionUser(1);

      expect(prisma.appUser.findUnique).toHaveBeenCalledWith({
        where: { id: 1, deletedOn: null },
        select: {
          id: true,
          email: true,
          userRole: { select: { role: { select: { label: true } } } },
        },
      });
      expect(result).toBe(user);
    });
  });

  describe('findByEmail', () => {
    it('cherche par email', async () => {
      const user = { id: 1, email: 'test@test.com' };
      prisma.appUser.findUnique.mockResolvedValue(user);

      const result = await service.findByEmail('test@test.com');

      expect(prisma.appUser.findUnique).toHaveBeenCalledWith({
        where: { email: 'test@test.com', deletedOn: null },
      });
      expect(result).toBe(user);
    });
  });

  describe('update', () => {
    it('met à jour le user ciblé avec le dto', async () => {
      const dto = { firstName: 'Jean' };
      const updated = { id: 1, firstName: 'Jean' };
      prisma.appUser.update.mockResolvedValue(updated);

      const result = await service.update(1, dto);

      expect(prisma.appUser.update).toHaveBeenCalledWith({
        where: { id: 1, deletedOn: null },
        data: dto,
        omit: { password: true },
      });
      expect(result).toBe(updated);
    });
  });

  describe('anonymize', () => {
    it('soft delete les vélos et adresses, écrase les données perso dans une transaction', async () => {
      const bikeOp = Symbol('bikeOp');
      const userOp = Symbol('userOp');
      const addressScrubOp = Symbol('addressScrubOp');
      const addressDeleteOp = Symbol('addressDeleteOp');
      const locationOp = Symbol('locationOp');
      prisma.$executeRaw.mockReturnValue(locationOp);
      prisma.bike.updateMany.mockReturnValue(bikeOp);
      prisma.appUser.update.mockReturnValue(userOp);
      prisma.address.updateMany
        .mockReturnValueOnce(addressScrubOp)
        .mockReturnValueOnce(addressDeleteOp);

      await service.anonymize(1);

      expect(prisma.bike.updateMany).toHaveBeenCalledWith({
        where: { userId: 1, deletedOn: null },
        data: { deletedOn: expect.any(Date) },
      });
      expect(prisma.appUser.update).toHaveBeenCalledWith({
        where: { id: 1, deletedOn: null },
        data: {
          email: 'deleted-1@invalid',
          firstName: 'Utilisateur',
          lastName: 'supprimé',
          password: expect.any(String),
          deletedOn: expect.any(Date),
        },
        select: { id: true },
      });
      expect(prisma.address.updateMany).toHaveBeenNthCalledWith(1, {
        where: { userId: 1 },
        data: { number: null, street: 'Adresse supprimée' },
      });
      expect(prisma.address.updateMany).toHaveBeenNthCalledWith(2, {
        where: { userId: 1, deletedOn: null },
        data: { deletedOn: expect.any(Date) },
      });
      expect(prisma.$transaction).toHaveBeenCalledWith([
        bikeOp,
        userOp,
        addressScrubOp,
        addressDeleteOp,
        locationOp,
      ]);
    });
  });

  describe('findCredentialsById', () => {
    it('ne sélectionne que id et password, en excluant les supprimés', async () => {
      const credentials = { id: 1, password: 'hash' };
      prisma.appUser.findUnique.mockResolvedValue(credentials);

      const result = await service.findCredentialsById(1);

      expect(prisma.appUser.findUnique).toHaveBeenCalledWith({
        where: { id: 1, deletedOn: null },
        select: { id: true, password: true },
      });
      expect(result).toBe(credentials);
    });
  });

  describe('updatePassword', () => {
    it('écrit le hash sur le user ciblé sans le renvoyer', async () => {
      prisma.appUser.update.mockResolvedValue({ id: 1 });

      const result = await service.updatePassword(1, 'new-hash');

      expect(prisma.appUser.update).toHaveBeenCalledWith({
        where: { id: 1, deletedOn: null },
        data: { password: 'new-hash' },
        select: { id: true },
      });
      expect(result).toEqual({ id: 1 });
    });
  });

  describe('findSchedulesByRole', () => {
    it('liste les users actifs ayant le rôle avec les plages de leur modèle', async () => {
      const users = [{ id: 2, planningTemplate: null }];
      prisma.appUser.findMany.mockResolvedValue(users);

      const result = await service.findSchedulesByRole('mechanic');

      expect(prisma.appUser.findMany).toHaveBeenCalledWith({
        where: {
          deletedOn: null,
          isActive: true,
          userRole: { some: { role: { label: 'mechanic' } } },
        },
        select: {
          id: true,
          planningTemplate: {
            select: {
              periods: {
                select: { dayOfWeek: true, startMinute: true, endMinute: true },
              },
            },
          },
        },
        orderBy: { id: 'asc' },
      });
      expect(result).toBe(users);
    });
  });

  describe('findActiveByRole', () => {
    it('liste les users actifs ayant le rôle, avec leur modèle de planning', async () => {
      const users = [{ id: 2 }];
      prisma.appUser.findMany.mockResolvedValue(users);

      const result = await service.findActiveByRole('mechanic');

      expect(prisma.appUser.findMany).toHaveBeenCalledWith({
        where: {
          deletedOn: null,
          isActive: true,
          userRole: { some: { role: { label: 'mechanic' } } },
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          planningTemplate: { select: { id: true, label: true } },
          zone: { select: { id: true, label: true } },
        },
        orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
      });
      expect(result).toBe(users);
    });
  });

  describe('assignPlanningTemplate', () => {
    it('affecte le modèle au user non supprimé ayant le rôle', async () => {
      prisma.appUser.updateMany.mockResolvedValue({ count: 1 });

      await expect(
        service.assignPlanningTemplate(5, 'mechanic', 3),
      ).resolves.toBeUndefined();

      expect(prisma.appUser.updateMany).toHaveBeenCalledWith({
        where: {
          id: 5,
          deletedOn: null,
          userRole: { some: { role: { label: 'mechanic' } } },
        },
        data: { planningTemplateId: 3 },
      });
    });

    it('accepte null pour retirer le modèle', async () => {
      prisma.appUser.updateMany.mockResolvedValue({ count: 1 });

      await service.assignPlanningTemplate(5, 'mechanic', null);

      expect(prisma.appUser.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ data: { planningTemplateId: null } }),
      );
    });

    it('lève NotFoundException si aucun user ne correspond', async () => {
      prisma.appUser.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.assignPlanningTemplate(5, 'mechanic', 3),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('assignZone', () => {
    it('affecte la zone au user non supprimé ayant le rôle', async () => {
      prisma.appUser.updateMany.mockResolvedValue({ count: 1 });

      await expect(
        service.assignZone(5, 'mechanic', 7),
      ).resolves.toBeUndefined();

      expect(prisma.appUser.updateMany).toHaveBeenCalledWith({
        where: {
          id: 5,
          deletedOn: null,
          userRole: { some: { role: { label: 'mechanic' } } },
        },
        data: { zoneId: 7 },
      });
    });

    it('lève NotFoundException si aucun user ne correspond', async () => {
      prisma.appUser.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.assignZone(5, 'mechanic', null)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('countActiveByZone', () => {
    it('compte les users non supprimés affectés à la zone', async () => {
      prisma.appUser.count.mockResolvedValue(2);

      await expect(service.countActiveByZone(7)).resolves.toBe(2);
      expect(prisma.appUser.count).toHaveBeenCalledWith({
        where: { zoneId: 7, deletedOn: null },
      });
    });
  });
});
