import { Test, TestingModule } from '@nestjs/testing';
import { ZonesController } from './zones.controller';
import { ZonesService } from './zones.service';

describe('ZonesController', () => {
  let controller: ZonesController;
  let service: {
    findAll: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
    remove: jest.Mock;
  };

  const dto = {
    label: 'Pau centre',
    boundary: { type: 'Polygon' as const, coordinates: [] },
  };

  beforeEach(async () => {
    service = {
      findAll: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ZonesController],
      providers: [{ provide: ZonesService, useValue: service }],
    }).compile();

    controller = module.get<ZonesController>(ZonesController);
  });
  it('findAll délègue au service', () => {
    service.findAll.mockReturnValue('zones');
    expect(controller.findAll()).toBe('zones');
  });

  it('create délègue au service', () => {
    service.create.mockReturnValue('zone');
    expect(controller.create(dto)).toBe('zone');
    expect(service.create).toHaveBeenCalledWith(dto);
  });

  it("update délègue au service avec l'id", () => {
    service.update.mockReturnValue('zone');
    expect(controller.update(1, dto)).toBe('zone');
    expect(service.update).toHaveBeenCalledWith(1, dto);
  });

  it("remove délègue au service avec l'id", () => {
    service.remove.mockReturnValue('done');
    expect(controller.remove(1)).toBe('done');
    expect(service.remove).toHaveBeenCalledWith(1);
  });
});
