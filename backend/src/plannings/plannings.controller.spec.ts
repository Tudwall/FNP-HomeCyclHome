import { Test, TestingModule } from '@nestjs/testing';
import { PlanningsController } from './plannings.controller';
import { PlanningsService } from './plannings.service';

const DTO = {
  label: 'Semaine',
  periods: [{ dayOfWeek: 1, startMinute: 540, endMinute: 720 }],
};

describe('PlanningsController', () => {
  let controller: PlanningsController;
  let service: { findAll: jest.Mock; create: jest.Mock; update: jest.Mock };

  beforeEach(async () => {
    service = { findAll: jest.fn(), create: jest.fn(), update: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PlanningsController],
      providers: [{ provide: PlanningsService, useValue: service }],
    }).compile();

    controller = module.get<PlanningsController>(PlanningsController);
  });

  it('findAll délègue au service', async () => {
    service.findAll.mockResolvedValue([]);

    await expect(controller.findAll()).resolves.toEqual([]);
    expect(service.findAll).toHaveBeenCalled();
  });

  it('create délègue avec le DTO', async () => {
    service.create.mockResolvedValue({ id: 1 });

    await expect(controller.create(DTO)).resolves.toEqual({ id: 1 });
    expect(service.create).toHaveBeenCalledWith(DTO);
  });

  it("update délègue avec l'id et le DTO", async () => {
    service.update.mockResolvedValue({ id: 3 });

    await expect(controller.update(3, DTO)).resolves.toEqual({ id: 3 });
    expect(service.update).toHaveBeenCalledWith(3, DTO);
  });
});
