import { Test, TestingModule } from '@nestjs/testing';
import { Role } from 'src/auth/roles';
import { UsersService } from 'src/users/users.service';
import { MechanicsController } from './mechanics.controller';

describe('MechanicsController', () => {
  let controller: MechanicsController;
  let usersService: {
    findActiveByRole: jest.Mock;
    assignPlanningTemplate: jest.Mock;
    assignZone: jest.Mock;
  };

  beforeEach(async () => {
    usersService = {
      findActiveByRole: jest.fn(),
      assignPlanningTemplate: jest.fn(),
      assignZone: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [MechanicsController],
      providers: [{ provide: UsersService, useValue: usersService }],
    }).compile();

    controller = module.get<MechanicsController>(MechanicsController);
  });

  it('findAll délègue avec le rôle mécanicien', async () => {
    usersService.findActiveByRole.mockResolvedValue([]);

    await expect(controller.findAll()).resolves.toEqual([]);
    expect(usersService.findActiveByRole).toHaveBeenCalledWith(Role.Mechanic);
  });

  it("assignPlanningTemplate délègue avec l'id, le rôle mécanicien et le modèle", async () => {
    usersService.assignPlanningTemplate.mockResolvedValue(undefined);

    await expect(
      controller.assignPlanningTemplate(5, { templateId: 3 }),
    ).resolves.toBeUndefined();
    expect(usersService.assignPlanningTemplate).toHaveBeenCalledWith(
      5,
      Role.Mechanic,
      3,
    );
  });

  it("assignZone délègue avec l'id, le rôle mécanicien et la zone", async () => {
    usersService.assignZone.mockResolvedValue(undefined);

    await expect(
      controller.assignZone(5, { zoneId: 7 }),
    ).resolves.toBeUndefined();
    expect(usersService.assignZone).toHaveBeenCalledWith(5, Role.Mechanic, 7);
  });
});
