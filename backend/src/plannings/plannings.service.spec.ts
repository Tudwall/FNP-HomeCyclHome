import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from 'prisma/prisma.service';
import { PlanningsService } from './plannings.service';

const TEMPLATE_SELECT = {
  id: true,
  label: true,
  periods: {
    select: { dayOfWeek: true, startMinute: true, endMinute: true },
    orderBy: [{ dayOfWeek: 'asc' }, { startMinute: 'asc' }],
  },
};

const MORNING = { dayOfWeek: 1, startMinute: 540, endMinute: 720 };

describe('PlanningsService', () => {
  let service: PlanningsService;
  let prisma: {
    planningTemplate: {
      findMany: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
  };

  beforeEach(async () => {
    prisma = {
      planningTemplate: {
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlanningsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<PlanningsService>(PlanningsService);
  });

  it('findAll liste les modèles triés par libellé', async () => {
    const templates = [{ id: 1 }];
    prisma.planningTemplate.findMany.mockResolvedValue(templates);

    await expect(service.findAll()).resolves.toBe(templates);
    expect(prisma.planningTemplate.findMany).toHaveBeenCalledWith({
      select: TEMPLATE_SELECT,
      orderBy: { label: 'asc' },
    });
  });

  it('create crée le modèle et ses plages en une requête', async () => {
    const created = { id: 1 };
    prisma.planningTemplate.create.mockResolvedValue(created);

    await expect(
      service.create({ label: 'Semaine', periods: [MORNING] }),
    ).resolves.toBe(created);
    expect(prisma.planningTemplate.create).toHaveBeenCalledWith({
      data: {
        label: 'Semaine',
        periods: { createMany: { data: [MORNING] } },
      },
      select: TEMPLATE_SELECT,
    });
  });

  it('update remplace le libellé et toutes les plages', async () => {
    const updated = { id: 3 };
    prisma.planningTemplate.update.mockResolvedValue(updated);

    await expect(
      service.update(3, { label: 'Matin', periods: [MORNING] }),
    ).resolves.toBe(updated);
    expect(prisma.planningTemplate.update).toHaveBeenCalledWith({
      where: { id: 3 },
      data: {
        label: 'Matin',
        periods: { deleteMany: {}, createMany: { data: [MORNING] } },
      },
      select: TEMPLATE_SELECT,
    });
  });

  it("plages invalides -> BadRequestException, rien n'est écrit", () => {
    const overlapping = [MORNING, { ...MORNING, startMinute: 600 }];

    expect(() => service.create({ label: 'X', periods: overlapping })).toThrow(
      BadRequestException,
    );
    expect(() =>
      service.update(3, { label: 'X', periods: overlapping }),
    ).toThrow(BadRequestException);
    expect(prisma.planningTemplate.create).not.toHaveBeenCalled();
    expect(prisma.planningTemplate.update).not.toHaveBeenCalled();
  });
});
