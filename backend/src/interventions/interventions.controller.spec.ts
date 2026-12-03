import { Test, TestingModule } from '@nestjs/testing';
import { InterventionsController } from './interventions.controller';
import { InterventionsService } from './interventions.service';
import { CreateInterventionDto } from './dto/create-intervention.dto';

describe('InterventionsController', () => {
  let controller: InterventionsController;
  let service: {
    findAvailableSlots: jest.Mock;
    create: jest.Mock;
  };

  beforeEach(async () => {
    service = {
      findAvailableSlots: jest.fn(),
      create: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [InterventionsController],
      providers: [{ provide: InterventionsService, useValue: service }],
    }).compile();

    controller = module.get<InterventionsController>(InterventionsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('findAvailableSlots délègue au service', async () => {
    const availableSlots = [];
    service.findAvailableSlots.mockResolvedValue(availableSlots);

    await expect(controller.findAvailableSlots()).resolves.toBe(availableSlots);
  });

  it("create délègue au service avec l'id de l'user", async () => {
    const dto: CreateInterventionDto = {
      bikeId: 3,
      jobId: 4,
      startsAt: '2027-03-22T08:00:00Z',
    };
    const created = { id: 10 };
    service.create.mockResolvedValue(created);

    await expect(
      controller.create({ userId: 1, email: 'a@test.com' }, dto),
    ).resolves.toBe(created);
    expect(service.create).toHaveBeenCalledWith(1, dto);
  });
});
