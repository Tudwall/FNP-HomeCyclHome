import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from 'prisma/prisma.service';
import {
  buildFreeSlots,
  buildSlots,
  MIN_LEAD_MINUTES,
  type Slot,
} from './slots';
import { AddressesService } from 'src/addresses/addresses.service';
import { CreateInterventionDto } from './dto/create-intervention.dto';
import { BikesService } from 'src/bikes/bikes.service';
import { UsersService } from 'src/users/users.service';
import type { Prisma } from 'src/generated/prisma/client';
import { Role } from 'src/auth/roles';

export const MAX_UPCOMING_INTERVENTIONS = 3;

const INTERVENTION_SUMMARY = {
  id: true,
  status: true,
  startsAt: true,
  endsAt: true,
  job: { select: { name: true } },
  bike: {
    select: {
      id: true,
      bikeModel: {
        select: { name: true, bikeBrand: { select: { name: true } } },
      },
    },
  },
  payment: { select: { amount: true, status: true } },
} as const satisfies Prisma.interventionSelect;

const toInstant = (date: Date) =>
  Temporal.Instant.fromEpochMilliseconds(date.getTime());

@Injectable()
export class InterventionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly addressesService: AddressesService,
    private readonly bikesService: BikesService,
    private readonly usersService: UsersService,
  ) {}

  private async loadAvailability(now: Temporal.Instant) {
    const [mechanics, bookings] = await Promise.all([
      this.usersService.findSchedulesByRole(Role.Mechanic),
      this.prisma.intervention.findMany({
        where: {
          cancelledOn: null,
          endsAt: { gt: new Date(now.epochMilliseconds) },
        },
        select: { mechanicId: true, startsAt: true, endsAt: true },
      }),
    ]);

    return {
      schedules: mechanics.map((mechanic) => ({
        mechanicId: mechanic.id,
        periods: mechanic.planningTemplate?.periods ?? [],
      })),
      bookings: bookings.map((booking) => ({
        mechanicId: booking.mechanicId,
        startsAt: toInstant(booking.startsAt),
        endsAt: toInstant(booking.endsAt),
      })),
    };
  }

  async create(userId: number, dto: CreateInterventionDto) {
    const now = Temporal.Now.instant();
    const { schedules, bookings } = await this.loadAvailability(now);
    const matches = (slot: Slot) => slot.startsAt.toString() === dto.startsAt;

    const slot = schedules
      .flatMap((schedule) => buildSlots(now, schedule.periods))
      .find(matches);
    if (!slot) throw new BadRequestException('Créneau invalide');

    const mechanic = schedules.find((schedule) =>
      buildFreeSlots(now, schedule, bookings).some(matches),
    );
    if (!mechanic) throw new ConflictException('Créneau déjà réservé');

    const [bike, job, address, upcoming] = await Promise.all([
      this.bikesService.findOne(userId, dto.bikeId),
      this.prisma.job.findUnique({
        where: { id: dto.jobId },
        select: { id: true, price: true },
      }),
      this.addressesService.findActive(userId),
      this.prisma.intervention.count({
        where: {
          bike: { userId },
          cancelledOn: null,
          deletedOn: null,
          endsAt: { gt: new Date(now.epochMilliseconds) },
        },
      }),
    ]);

    if (!job) throw new NotFoundException('Prestation introuvable');
    if (!address)
      throw new UnprocessableEntityException('Adresse requise pour réserver');
    if (upcoming >= MAX_UPCOMING_INTERVENTIONS)
      throw new ForbiddenException(
        'Nombre maximum de réservations à venir atteint',
      );

    const intervention = await this.prisma.intervention.create({
      data: {
        startsAt: new Date(slot.startsAt.epochMilliseconds),
        endsAt: new Date(slot.endsAt.epochMilliseconds),
        bikeId: bike.id,
        jobId: job.id,
        addressId: address.id,
        mechanicId: mechanic.mechanicId,
        payment: { create: { amount: job.price } },
      },
      select: { id: true, status: true },
    });

    return {
      ...intervention,
      startsAt: slot.startsAt.toString(),
      endsAt: slot.endsAt.toString(),
    };
  }

  findAll(userId: number) {
    return this.prisma.intervention.findMany({
      where: { deletedOn: null, bike: { userId } },
      select: INTERVENTION_SUMMARY,
      orderBy: { startsAt: 'desc' },
    });
  }

  async cancel(userId: number, id: number): Promise<void> {
    const now = Temporal.Now.instant();
    const deadline = now.add({ minutes: MIN_LEAD_MINUTES });

    const { count } = await this.prisma.intervention.updateMany({
      where: {
        id,
        bike: { userId },
        deletedOn: null,
        status: 'pending',
        startsAt: { gte: new Date(deadline.epochMilliseconds) },
      },
      data: {
        status: 'cancelled',
        cancelledOn: new Date(now.epochMilliseconds),
      },
    });
    if (count > 0) return;

    const intervention = await this.prisma.intervention.findFirst({
      where: { id, bike: { userId }, deletedOn: null },
      select: { id: true },
    });
    if (!intervention) throw new NotFoundException('Intervention introuvable');
    throw new ConflictException('Cette intervention ne peut plus être annulée');
  }

  async findAvailableSlots() {
    const now = Temporal.Now.instant();
    const { schedules, bookings } = await this.loadAvailability(now);
    const free = new Map(
      schedules
        .flatMap((schedule) => buildFreeSlots(now, schedule, bookings))
        .map((slot) => [slot.startsAt.toString(), slot]),
    );

    return [...free.values()]
      .toSorted((a, b) => Temporal.Instant.compare(a.startsAt, b.startsAt))
      .map((slot) => ({
        startsAt: slot.startsAt.toString(),
        endsAt: slot.endsAt.toString(),
      }));
  }
}
