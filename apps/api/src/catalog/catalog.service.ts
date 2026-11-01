import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AvailabilityClock } from '../availability/availability-clock';
import { Database } from '../database';
import { DatabaseLocks } from '../database-locks';
import { Professional } from '../generated/prisma/client';
import { EstablishmentDto, ProfessionalDto, ServiceDto } from './dto/catalog.dto';

const publicService = {
  id: true,
  name: true,
  description: true,
  priceCents: true,
  durationMinutes: true,
} as const;

const publicProfessional = { id: true, name: true, bio: true } as const;

@Injectable()
export class CatalogService {
  constructor(
    private readonly db: Database,
    private readonly locks: DatabaseLocks,
    private readonly clock: AvailabilityClock,
  ) {}

  async establishment() {
    const establishment = await this.db.establishment.findUnique({
      where: { id: 1 },
      select: { name: true, address: true, phone: true, timezone: true },
    });

    if (!establishment) throw new NotFoundException('Estabelecimento ainda não configurado.');

    return establishment;
  }

  async updateEstablishment(data: EstablishmentDto) {
    await this.db.establishment.upsert({
      where: { id: 1 },
      create: { id: 1, ...data },
      update: data,
    });

    return this.establishment();
  }

  services() {
    return this.db.service.findMany({
      where: { active: true },
      select: publicService,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }

  async service(id: string) {
    const service = await this.db.service.findFirst({
      where: { id, active: true },
      select: publicService,
    });

    if (!service) throw new NotFoundException('Serviço indisponível. Atualize o catálogo.');

    return service;
  }

  async professionals(serviceId: string) {
    await this.service(serviceId);

    return this.db.professional.findMany({
      where: {
        active: true,
        services: { some: { serviceId, enabled: true, service: { active: true } } },
      },
      select: publicProfessional,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }

  async selection(serviceId: string, professionalId: string) {
    // Check both active states and the enabled qualification together before returning a selection.
    const qualification = await this.db.professionalService.findFirst({
      where: {
        serviceId,
        professionalId,
        enabled: true,
        service: { active: true },
        professional: { active: true },
      },
      select: { service: { select: publicService }, professional: { select: publicProfessional } },
    });

    if (!qualification) throw new NotFoundException('Seleção indisponível. Atualize o catálogo.');

    return qualification;
  }

  async managedServices() {
    const services = await this.db.service.findMany({
      include: {
        _count: {
          select: {
            reservations: { where: { status: 'CONFIRMED', startAt: { gt: this.clock.now() } } },
          },
        },
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });

    return services.map(({ _count, ...service }) => ({
      ...service,
      futureReservationCount: _count.reservations,
    }));
  }

  async createService(data: ServiceDto) {
    return this.db.service.create({ data });
  }

  async updateService(id: string, data: ServiceDto) {
    const updated = await this.db.service.updateMany({ where: { id }, data });

    if (!updated.count) throw new NotFoundException('Serviço não encontrado.');

    return this.db.service.findUniqueOrThrow({ where: { id } });
  }

  async managedProfessionals() {
    const professionals = await this.db.professional.findMany({
      include: {
        services: { where: { enabled: true }, select: { serviceId: true } },
        _count: {
          select: {
            reservations: { where: { status: 'CONFIRMED', startAt: { gt: this.clock.now() } } },
          },
        },
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });

    return professionals.map(({ services, _count, ...professional }) => ({
      ...professional,
      futureReservationCount: _count.reservations,
      serviceIds: services.map(({ serviceId }) => serviceId),
    }));
  }

  async saveProfessional(data: ProfessionalDto, id?: string) {
    const { serviceIds, ...profile } = data;

    return this.db.$transaction(async (tx) => {
      const count = await tx.service.count({ where: { id: { in: serviceIds } } });

      if (count !== serviceIds.length)
        throw new BadRequestException('Há serviços que não existem.');

      let professional: Professional;

      if (id) {
        // Serializa edições simultâneas antes de substituir as habilitações.
        const locked = await this.locks.lockProfessional(tx, id);

        if (!locked) throw new NotFoundException('Profissional não encontrado.');

        professional = await tx.professional.update({ where: { id }, data: profile });
      } else {
        professional = await tx.professional.create({ data: profile });
      }

      await tx.professionalService.updateMany({
        where: { professionalId: professional.id },
        data: { enabled: false },
      });

      for (const serviceId of serviceIds) {
        await tx.professionalService.upsert({
          where: { professionalId_serviceId: { professionalId: professional.id, serviceId } },
          create: { professionalId: professional.id, serviceId },
          update: { enabled: true },
        });
      }

      return { ...professional, serviceIds };
    });
  }
}
