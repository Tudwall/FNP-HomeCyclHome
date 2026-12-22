import { Module } from '@nestjs/common';
import { UsersModule } from 'src/users/users.module';
import { MechanicsController } from './mechanics.controller';

@Module({
  imports: [UsersModule],
  controllers: [MechanicsController],
})
export class MechanicsModule {}
