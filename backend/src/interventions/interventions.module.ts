import { Module } from '@nestjs/common';
import { InterventionsController } from './interventions.controller';
import { InterventionsService } from './interventions.service';
import { AddressesModule } from 'src/addresses/addresses.module';
import { BikesModule } from 'src/bikes/bikes.module';
import { UsersModule } from 'src/users/users.module';

@Module({
  controllers: [InterventionsController],
  providers: [InterventionsService],
  imports: [AddressesModule, BikesModule, UsersModule],
})
export class InterventionsModule {}
