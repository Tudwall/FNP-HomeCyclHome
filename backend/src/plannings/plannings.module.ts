import { Module } from '@nestjs/common';
import { PlanningsController } from './plannings.controller';
import { PlanningsService } from './plannings.service';
import { UsersModule } from 'src/users/users.module';
import { MechanicsController } from './mechanics.controller';

@Module({
  imports: [UsersModule],
  controllers: [PlanningsController, MechanicsController],
  providers: [PlanningsService],
  exports: [PlanningsService],
})
export class PlanningsModule {}
