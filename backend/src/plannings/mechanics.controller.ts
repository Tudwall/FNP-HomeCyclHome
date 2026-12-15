import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Put,
} from '@nestjs/common';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { Role } from 'src/auth/roles';
import { UsersService } from 'src/users/users.service';
import { AssignPlanningTemplateDto } from './dto/assign-planning-template.dto';

@Roles(Role.Admin)
@Controller('mechanics')
export class MechanicsController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  findAll() {
    return this.usersService.findActiveByRole(Role.Mechanic);
  }

  @Put(':id/planning-template')
  @HttpCode(HttpStatus.NO_CONTENT)
  assignPlanningTemplate(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AssignPlanningTemplateDto,
  ) {
    return this.usersService.assignPlanningTemplate(
      id,
      Role.Mechanic,
      dto.templateId,
    );
  }
}
