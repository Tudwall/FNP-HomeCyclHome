import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
} from '@nestjs/common';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { Role } from 'src/auth/roles';
import { PlanningsService } from './plannings.service';
import { PlanningTemplateDto } from './dto/planning-template.dto';

@Roles(Role.Admin)
@Controller('planning-templates')
export class PlanningsController {
  constructor(private readonly planningsService: PlanningsService) {}

  @Get()
  findAll() {
    return this.planningsService.findAll();
  }

  @Post()
  create(@Body() dto: PlanningTemplateDto) {
    return this.planningsService.create(dto);
  }

  @Put(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: PlanningTemplateDto,
  ) {
    return this.planningsService.update(id, dto);
  }
}
