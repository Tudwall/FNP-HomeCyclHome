import { Test, TestingModule } from '@nestjs/testing';
import { InterventionsController } from './interventions.controller';
import { InterventionsService } from './interventions.service';

describe('InterventionsController', () => {
  let controller: InterventionsController;
  let service: {
    findAvailableSlots: jest.Mock;
  };

  beforeEach(async () => {
    service = {
      findAvailableSlots: jest.fn(),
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
});
