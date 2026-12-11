import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  UnprocessableEntityException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from 'prisma/prisma.service';
import { buildSlots, MIN_LEAD_MINUTES } from './slots';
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

@Injectable()
export class InterventionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly addressesService: AddressesService,
    private readonly bikesService: BikesService,
    private readonly usersService: UsersService,
  ) {}

  private async findMechanicId() {
    const mechanic = await this.usersService.findFirstActiveByRole(
      Role.Mechanic,
    );
    if (!mechanic) {
      throw new InternalServerErrorException('Aucun mécanicien configuré');
    }
    return mechanic.id;
  }

  async create(userId: number, dto: CreateInterventionDto) {
    const now = Temporal.Now.instant();
    const slot = buildSlots(now).find(
      (s) => s.startsAt.toString() === dto.startsAt,
    );
    if (!slot) throw new BadRequestException('Créneau invalide');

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

    const mechanicId = await this.findMechanicId();

    const intervention = await this.prisma.intervention.create({
      data: {
        startsAt: new Date(slot.startsAt.epochMilliseconds),
        endsAt: new Date(slot.endsAt.epochMilliseconds),
        bikeId: bike.id,
        jobId: job.id,
        addressId: address.id,
        mechanicId,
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
