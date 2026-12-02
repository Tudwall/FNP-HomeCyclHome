import { Test, TestingModule } from '@nestjs/testing';
import { InterventionsService } from './interventions.service';
import { PrismaService } from 'prisma/prisma.service';

describe('InterventionsService', () => {
  let service: InterventionsService;
  let prisma: { intervention: { findMany: jest.Mock } };

  beforeEach(async () => {
    prisma = { intervention: { findMany: jest.fn() } };
    jest
      .spyOn(Temporal.Now, 'instant')
      .mockReturnValue(Temporal.Instant.from('2027-03-22T07:00:00Z'));

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InterventionsService,
        { provide: PrismaService, useValue: prisma },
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
    it('cherche les interventions non annulées sur la fenêtre des créneaux', async () => {
      prisma.intervention.findMany.mockResolvedValue([]);

      await service.findAvailableSlots();

      expect(prisma.intervention.findMany).toHaveBeenCalledWith({
        where: {
          cancelledOn: null,
          startsAt: {
            gte: new Date('2027-03-22T08:00:00Z'),
            lte: new Date('2027-04-20T15:00:00Z'),
          },
        },
        select: { startsAt: true },
      });
    });

    it('retire les créneaux déjà pris et sérialise en ISO UTC', async () => {
      prisma.intervention.findMany.mockResolvedValue([
        { startsAt: new Date('2027-03-22T09:00:00Z') },
      ]);

      const result = await service.findAvailableSlots();

      expect(result).toHaveLength(181);
      expect(result.slice(0, 2)).toEqual([
        { startsAt: '2027-03-22T08:00:00Z', endsAt: '2027-03-22T09:00:00Z' },
        { startsAt: '2027-03-22T10:00:00Z', endsAt: '2027-03-22T11:00:00Z' },
      ]);
    });
  });
});
