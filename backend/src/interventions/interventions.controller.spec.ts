import { Test, TestingModule } from '@nestjs/testing';
import { InterventionsController } from './interventions.controller';
import { InterventionsService } from './interventions.service';
import { CreateInterventionDto } from './dto/create-intervention.dto';
import type { AuthUser } from 'src/auth/decorators/current-user.decorator';

const user: AuthUser = { userId: 1, email: 'alice@test.com', roles: [] };

describe('InterventionsController', () => {
  let controller: InterventionsController;
  let service: {
    findAvailableSlots: jest.Mock;
    findAll: jest.Mock;
    create: jest.Mock;
    cancel: jest.Mock;
  };

  beforeEach(async () => {
    service = {
      findAvailableSlots: jest.fn(),
      findAll: jest.fn(),
      create: jest.fn(),
      cancel: jest.fn(),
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

  it("findAll délègue au service avec l'id de l'user", async () => {
    const interventions = [];
    service.findAll.mockResolvedValue(interventions);

    await expect(controller.findAll(user)).resolves.toBe(interventions);
    expect(service.findAll).toHaveBeenCalledWith(1);
  });

  it("create délègue au service avec l'id de l'user", async () => {
    const dto: CreateInterventionDto = {
      bikeId: 3,
      jobId: 4,
      startsAt: '2027-03-22T08:00:00Z',
    };
    const created = { id: 10 };
    service.create.mockResolvedValue(created);

    await expect(controller.create(user, dto)).resolves.toBe(created);
    expect(service.create).toHaveBeenCalledWith(1, dto);
  });

  it("cancel délègue au service avec l'id de l'user et de l'intervention", async () => {
    service.cancel.mockResolvedValue(undefined);

    await expect(controller.cancel(user, 10)).resolves.toBeUndefined();
    expect(service.cancel).toHaveBeenCalledWith(1, 10);
  });
});
