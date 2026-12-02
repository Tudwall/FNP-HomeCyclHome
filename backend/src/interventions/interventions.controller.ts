import { Controller, Get } from '@nestjs/common';
import { InterventionsService } from './interventions.service';

@Controller('interventions')
export class InterventionsController {
  constructor(private readonly interventionsService: InterventionsService) {}

  @Get('slots')
  findAvailableSlots() {
    return this.interventionsService.findAvailableSlots();
  }
}
