import { Module } from '@nestjs/common';
import { ZonesController } from './zones.controller';
import { ZonesService } from './zones.service';
import { UsersModule } from 'src/users/users.module';

@Module({
  controllers: [ZonesController],
  providers: [ZonesService],
  imports: [UsersModule],
})
export class ZonesModule {}
