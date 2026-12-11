import {
  Body,
  Controller,
  Get,
  Post,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
} from '@nestjs/common';
import { InterventionsService } from './interventions.service';
import {
  type AuthUser,
  CurrentUser,
} from 'src/auth/decorators/current-user.decorator';
import { CreateInterventionDto } from './dto/create-intervention.dto';

@Controller('interventions')
export class InterventionsController {
  constructor(private readonly interventionsService: InterventionsService) {}

  @Get('slots')
  findAvailableSlots() {
    return this.interventionsService.findAvailableSlots();
  }

  @Get()
  findAll(@CurrentUser() user: AuthUser) {
    return this.interventionsService.findAll(user.userId);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateInterventionDto) {
    return this.interventionsService.create(user.userId, dto);
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.NO_CONTENT)
  cancel(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.interventionsService.cancel(user.userId, id);
  }
}
