import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from 'prisma/prisma.service';
import type { Prisma } from 'src/generated/prisma/client';
import { PlanningTemplateDto } from './dto/planning-template.dto';
import { arePeriodsValid, type Period } from './periods';

const TEMPLATE_SELECT = {
  id: true,
  label: true,
  periods: {
    select: { dayOfWeek: true, startMinute: true, endMinute: true },
    orderBy: [{ dayOfWeek: 'asc' }, { startMinute: 'asc' }],
  },
} as const satisfies Prisma.PlanningTemplateSelect;

@Injectable()
export class PlanningsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.planningTemplate.findMany({
      select: TEMPLATE_SELECT,
      orderBy: { label: 'asc' },
    });
  }

  create(dto: PlanningTemplateDto) {
    this.assertValidPeriods(dto.periods);
    return this.prisma.planningTemplate.create({
      data: {
        label: dto.label,
        periods: { createMany: { data: dto.periods } },
      },
      select: TEMPLATE_SELECT,
    });
  }

  update(id: number, dto: PlanningTemplateDto) {
    this.assertValidPeriods(dto.periods);
    return this.prisma.planningTemplate.update({
      where: { id },
      data: {
        label: dto.label,
        periods: { deleteMany: {}, createMany: { data: dto.periods } },
      },
      select: TEMPLATE_SELECT,
    });
  }

  private assertValidPeriods(periods: Period[]) {
    if (!arePeriodsValid(periods)) {
      throw new BadRequestException(
        'Plages horaires invalides ou qui se chevauchent',
      );
    }
  }
}
