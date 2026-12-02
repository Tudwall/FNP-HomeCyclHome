import { Injectable } from '@nestjs/common';
import { PrismaService } from 'prisma/prisma.service';
import { buildSlots } from './slots';

@Injectable()
export class InterventionsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAvailableSlots() {
    const slots = buildSlots(Temporal.Now.instant());
    const taken = await this.prisma.intervention.findMany({
      where: {
        cancelledOn: null,
        startsAt: {
          gte: new Date(slots[0].startsAt.epochMilliseconds),
          lte: new Date(slots[slots.length - 1].startsAt.epochMilliseconds),
        },
      },
      select: { startsAt: true },
    });
    const takenStarts = new Set(taken.map((i) => i.startsAt.getTime()));

    return slots
      .filter((slot) => !takenStarts.has(slot.startsAt.epochMilliseconds))
      .map((slot) => ({
        startsAt: slot.startsAt.toString(),
        endsAt: slot.endsAt.toString(),
      }));
  }
}
