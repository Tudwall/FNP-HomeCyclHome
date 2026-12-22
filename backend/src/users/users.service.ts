import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { PrismaService } from 'prisma/prisma.service';
import { AppUser, type Prisma } from '../generated/prisma/client';
import { randomBytes } from 'node:crypto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  create(createUserDto: CreateUserDto): Promise<AppUser> {
    return this.prisma.appUser.create({ data: createUserDto });
  }

  findAll() {
    return this.prisma.appUser.findMany({
      where: { deletedOn: null },
      omit: { password: true },
    });
  }

  findById(id: number) {
    return this.prisma.appUser.findUnique({
      where: { id, deletedOn: null },
      omit: { password: true },
    });
  }

  findSessionUser(id: number) {
    return this.prisma.appUser.findUnique({
      where: { id, deletedOn: null },
      select: {
        id: true,
        email: true,
        userRole: { select: { role: { select: { label: true } } } },
      },
    });
  }

  findByEmail(email: string): Promise<AppUser | null> {
    return this.prisma.appUser.findUnique({
      where: { email, deletedOn: null },
    });
  }

  findSchedulesByRole(label: string) {
    return this.prisma.appUser.findMany({
      where: {
        deletedOn: null,
        isActive: true,
        userRole: { some: { role: { label } } },
      },
      select: {
        id: true,
        planningTemplate: {
          select: {
            periods: {
              select: { dayOfWeek: true, startMinute: true, endMinute: true },
            },
          },
        },
      },
      orderBy: { id: 'asc' },
    });
  }

  findActiveByRole(label: string) {
    return this.prisma.appUser.findMany({
      where: {
        deletedOn: null,
        isActive: true,
        userRole: { some: { role: { label } } },
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        planningTemplate: { select: { id: true, label: true } },
        zone: { select: { id: true, label: true } },
      },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
    });
  }

  async assignPlanningTemplate(
    userId: number,
    role: string,
    templateId: number | null,
  ) {
    return this.updateActiveByRole(userId, role, {
      planningTemplateId: templateId,
    });
  }

  assignZone(userId: number, role: string, zoneId: number | null) {
    return this.updateActiveByRole(userId, role, { zoneId });
  }

  countActiveByZone(zoneId: number) {
    return this.prisma.appUser.count({ where: { zoneId, deletedOn: null } });
  }

  private async updateActiveByRole(
    userId: number,
    role: string,
    data: Pick<
      Prisma.AppUserUncheckedUpdateManyInput,
      'planningTemplateId' | 'zoneId'
    >,
  ): Promise<void> {
    const { count } = await this.prisma.appUser.updateMany({
      where: {
        id: userId,
        deletedOn: null,
        userRole: { some: { role: { label: role } } },
      },
      data,
    });
    if (count === 0) throw new NotFoundException('Mécanicien introuvable');
  }

  update(id: number, updateUserDto: UpdateUserDto) {
    return this.prisma.appUser.update({
      where: { id, deletedOn: null },
      data: updateUserDto,
      omit: { password: true },
    });
  }

  anonymize(id: number) {
    const now = new Date();
    return this.prisma.$transaction([
      this.prisma.bike.updateMany({
        where: { userId: id, deletedOn: null },
        data: { deletedOn: now },
      }),
      this.prisma.appUser.update({
        where: { id, deletedOn: null },
        data: {
          email: `deleted-${id}@invalid`,
          firstName: 'Utilisateur',
          lastName: 'supprimé',
          password: randomBytes(32).toString('hex'),
          deletedOn: now,
        },
        select: { id: true },
      }),
      this.prisma.address.updateMany({
        where: { userId: id },
        data: { number: null, street: 'Adresse supprimée' },
      }),
      this.prisma.address.updateMany({
        where: { userId: id, deletedOn: null },
        data: { deletedOn: now },
      }),
      this.prisma.$executeRaw`
      UPDATE full_address SET location = NULL WHERE user_id = ${id}`,
    ]);
  }

  findCredentialsById(id: number) {
    return this.prisma.appUser.findUnique({
      where: { id, deletedOn: null },
      select: { id: true, password: true },
    });
  }

  updatePassword(id: number, password: string) {
    return this.prisma.appUser.update({
      where: { id, deletedOn: null },
      data: { password },
      select: { id: true },
    });
  }
}
