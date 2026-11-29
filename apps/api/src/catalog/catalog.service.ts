import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AvailabilityService } from '../availability/availability.service';
import { AvailabilityClock } from '../availability/availability-clock';
import { localDate } from '../availability/availability-rules';
import { Database } from '../database';
import { DatabaseLocks } from '../database-locks';
import { Professional } from '../generated/prisma/client';
import { UnitAccess } from '../units/unit-access';
import {
  CategoryDto,
  EstablishmentDto,
  formatAddress,
  ProfessionalDto,
  PromotionDto,
  ServiceDto,
  TimezoneDto,
} from './dto/catalog.dto';

const publicService = {
  id: true,
  name: true,
  description: true,
  priceCents: true,
  durationMinutes: true,
  categoryId: true,
} as const;

const publicProfessional = { id: true, name: true, bio: true } as const;

/** Habilitação reservável: vínculo ativo com serviço ativo (serviço e profissional são da mesma unidade). */
const bookable = { enabled: true, service: { active: true } } as const;

const establishmentFields = {
  id: true,
  name: true,
  address: true,
  phone: true,
  timezone: true,
  active: true,
  postalCode: true,
  street: true,
  number: true,
  complement: true,
  neighborhood: true,
  city: true,
  state: true,
} as const;

/** Datas `@db.Date` chegam como meia-noite UTC; a API expõe a data civil "AAAA-MM-DD". */
const civil = (date: Date) => date.toISOString().slice(0, 10);
const dateValue = (date: string) => new Date(`${date}T00:00:00Z`);

type PromotionRow = {
  id: string;
  serviceId: string;
  kind: 'PERCENT' | 'AMOUNT';
  value: number;
  startDate: Date;
  endDate: Date;
};

const promotionView = (row: PromotionRow) => ({
  kind: row.kind,
  value: row.value,
  startDate: civil(row.startDate),
  endDate: civil(row.endDate),
});

@Injectable()
export class CatalogService {
  constructor(
    private readonly db: Database,
    private readonly locks: DatabaseLocks,
    private readonly clock: AvailabilityClock,
    private readonly units: UnitAccess,
    private readonly availability: AvailabilityService,
  ) {}

  /** Unidades ativas, para o cliente escolher onde agendar. */
  publicUnits() {
    return this.db.establishment.findMany({
      where: { active: true },
      select: { id: true, name: true, address: true, phone: true, timezone: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }

  async publicEstablishment(unitId: number) {
    const unit = await this.units.publicUnit(unitId);

    return this.db.establishment.findUniqueOrThrow({
      where: { id: unit.id },
      select: { name: true, address: true, phone: true, timezone: true },
    });
  }

  async establishment(managerId: string, unitId: number) {
    const unit = await this.units.managedUnit(managerId, unitId);

    return this.db.establishment.findUniqueOrThrow({
      where: { id: unit.id },
      select: establishmentFields,
    });
  }

  async updateEstablishment(managerId: string, unitId: number, data: EstablishmentDto) {
    const unit = await this.units.managedUnit(managerId, unitId);

    await this.db.establishment.update({
      where: { id: unit.id },
      data: { ...data, address: formatAddress(data) },
    });

    return this.establishment(managerId, unit.id);
  }

  async updateTimezone(managerId: string, unitId: number, data: TimezoneDto) {
    const unit = await this.units.managedUnit(managerId, unitId);

    await this.db.$transaction(async (tx) => {
      // Serializa com confirmações e expedientes, que bloqueiam o profissional antes de ler o fuso.
      const exists = await this.locks.lockUnitProfessionals(tx, unit.id);

      if (!exists) throw new NotFoundException('Unidade não encontrada.');

      await this.availability.assertTimezoneFits(tx, unit.id, data.timezone);
      await tx.establishment.update({ where: { id: unit.id }, data: { timezone: data.timezone } });
    });

    return this.establishment(managerId, unit.id);
  }

  async services(unitId: number, categoryId?: string) {
    const unit = await this.units.publicUnit(unitId);
    const services = await this.db.service.findMany({
      where: { active: true, unitId: unit.id, ...(categoryId ? { categoryId } : {}) },
      select: publicService,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });

    return this.withPromotions(services, unit.timezone);
  }

  /** Categorias ativas com ao menos um serviço ativo na unidade (sem chips vazios na Home). */
  async publicCategories(unitId: number) {
    const unit = await this.units.publicUnit(unitId);

    return this.db.serviceCategory.findMany({
      where: { active: true, services: { some: { active: true, unitId: unit.id } } },
      select: { id: true, name: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }

  async service(id: string) {
    const { unitId, unit, ...service } = await this.activeService(id);
    const [withPromotions] = await this.withPromotions([service], unit.timezone);

    return withPromotions;
  }

  async professionals(serviceId: string) {
    const { unitId } = await this.activeService(serviceId);

    return this.db.professional.findMany({
      where: {
        active: true,
        unitId,
        services: { some: { serviceId, enabled: true, service: { active: true } } },
      },
      select: publicProfessional,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }

  /** Profissionais ativos da unidade com ao menos um serviço reservável. */
  async publicProfessionals(unitId: number) {
    const unit = await this.units.publicUnit(unitId);
    const professionals = await this.db.professional.findMany({
      where: { active: true, unitId: unit.id, services: { some: bookable } },
      select: {
        ...publicProfessional,
        services: { where: bookable, select: { serviceId: true } },
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });

    return professionals.map(({ services, ...professional }) => ({
      ...professional,
      serviceIds: services.map(({ serviceId }) => serviceId),
    }));
  }

  async publicProfessional(id: string) {
    const professional = await this.db.professional.findFirst({
      where: { id, active: true, unit: { active: true }, services: { some: bookable } },
      select: {
        ...publicProfessional,
        unit: { select: { timezone: true } },
        services: {
          where: bookable,
          select: { service: { select: publicService } },
          orderBy: [{ service: { name: 'asc' } }, { serviceId: 'asc' }],
        },
      },
    });

    if (!professional)
      throw new NotFoundException('Profissional indisponível. Atualize o catálogo.');

    const { services, unit, ...data } = professional;

    return {
      ...data,
      services: await this.withPromotions(
        services.map(({ service }) => service),
        unit.timezone,
      ),
    };
  }

  async selection(serviceId: string, professionalId: string) {
    // Check both active states and the enabled qualification together before returning a selection.
    const qualification = await this.db.professionalService.findFirst({
      where: {
        serviceId,
        professionalId,
        enabled: true,
        service: { active: true },
        professional: { active: true, unit: { active: true } },
      },
      select: {
        service: { select: { ...publicService, unitId: true } },
        professional: {
          select: { ...publicProfessional, unit: { select: { id: true, timezone: true } } },
        },
      },
    });

    if (!qualification || qualification.service.unitId !== qualification.professional.unit.id)
      throw new NotFoundException('Seleção indisponível. Atualize o catálogo.');

    const { unitId, ...serviceData } = qualification.service;
    const { unit, ...professional } = qualification.professional;
    const [service] = await this.withPromotions([serviceData], unit.timezone);

    return { service, professional };
  }

  async managedServices(managerId: string, unitId: number) {
    const unit = await this.units.managedUnit(managerId, unitId);
    const services = await this.db.service.findMany({
      where: { unitId: unit.id },
      include: {
        _count: {
          select: {
            reservations: { where: { status: 'CONFIRMED', startAt: { gt: this.clock.now() } } },
          },
        },
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });

    const promotions = await this.currentPromotions(
      services.map((service) => service.id),
      unit.timezone,
    );

    return services.map(({ _count, ...service }) => ({
      ...service,
      futureReservationCount: _count.reservations,
      promotions: promotions
        .filter((promotion) => promotion.serviceId === service.id)
        .map((promotion) => ({ id: promotion.id, ...promotionView(promotion) })),
    }));
  }

  async createPromotion(managerId: string, serviceId: string, data: PromotionDto) {
    const { unit } = await this.managedService(managerId, serviceId);
    const today = this.today(unit.timezone);

    if (data.endDate < today)
      throw new BadRequestException('O período da promoção já terminou. Informe datas futuras.');

    return this.db.$transaction(async (tx) => {
      // Serializa promoções do mesmo serviço; a EXCLUDE do banco continua como garantia final.
      const exists = await this.locks.lockService(tx, serviceId);

      if (!exists) throw new NotFoundException('Serviço não encontrado.');

      const overlapping = await tx.servicePromotion.findFirst({
        where: {
          serviceId,
          startDate: { lte: dateValue(data.endDate) },
          endDate: { gte: dateValue(data.startDate) },
        },
        select: { id: true },
      });

      if (overlapping)
        throw new ConflictException({
          code: 'PROMOTION_OVERLAP',
          message: 'Já existe uma promoção deste serviço nesse período.',
        });

      const created = await tx.servicePromotion.create({
        data: {
          serviceId,
          kind: data.kind,
          value: data.value,
          startDate: dateValue(data.startDate),
          endDate: dateValue(data.endDate),
        },
      });

      return { id: created.id, ...promotionView(created) };
    });
  }

  async deletePromotion(managerId: string, serviceId: string, promotionId: string) {
    await this.managedService(managerId, serviceId);

    // Reservas guardam preço e desconto confirmados; remover a promoção não altera o histórico.
    const removed = await this.db.servicePromotion.deleteMany({
      where: { id: promotionId, serviceId },
    });

    if (!removed.count) throw new NotFoundException('Promoção não encontrada.');
  }

  /** Serviço ativo de unidade ativa, com o fuso da unidade para as promoções. */
  private async activeService(id: string) {
    const service = await this.db.service.findFirst({
      where: { id, active: true, unit: { active: true } },
      select: { ...publicService, unitId: true, unit: { select: { timezone: true } } },
    });

    if (!service) throw new NotFoundException('Serviço indisponível. Atualize o catálogo.');

    return service;
  }

  /** Serviço de uma unidade que o gestor pode gerir. */
  private async managedService(managerId: string, id: string) {
    const service = await this.db.service.findUnique({
      where: { id },
      select: { id: true, unit: { select: { id: true, timezone: true } } },
    });

    if (!service) throw new NotFoundException('Serviço não encontrado.');

    await this.units.assertManaged(managerId, service.unit.id);

    return service;
  }

  /** Promoções que ainda não terminaram (fim ≥ hoje no fuso da unidade), em ordem de início. */
  private async currentPromotions(serviceIds: string[], timezone: string) {
    if (!serviceIds.length) return [];

    return this.db.servicePromotion.findMany({
      where: {
        serviceId: { in: serviceIds },
        endDate: { gte: dateValue(this.today(timezone)) },
      },
      orderBy: [{ startDate: 'asc' }, { id: 'asc' }],
    });
  }

  private async withPromotions<T extends { id: string }>(services: T[], timezone: string) {
    const promotions = await this.currentPromotions(
      services.map((service) => service.id),
      timezone,
    );

    return services.map((service) => ({
      ...service,
      promotions: promotions
        .filter((promotion) => promotion.serviceId === service.id)
        .map(promotionView),
    }));
  }

  private today(timezone: string) {
    return localDate(this.clock.now(), timezone);
  }

  async createService(managerId: string, unitId: number, data: ServiceDto) {
    const unit = await this.units.managedUnit(managerId, unitId);

    await this.assertAssignableCategory(data.categoryId);

    return this.db.service.create({ data: { ...data, unitId: unit.id } });
  }

  async updateService(managerId: string, id: string, data: ServiceDto) {
    await this.managedService(managerId, id);

    await this.assertAssignableCategory(data.categoryId);

    return this.db.service.update({ where: { id }, data });
  }

  /** Categoria só pode ser atribuída a um serviço se existir e estiver ativa. */
  private async assertAssignableCategory(categoryId: string | null | undefined) {
    if (!categoryId) return;

    const category = await this.db.serviceCategory.findFirst({
      where: { id: categoryId, active: true },
      select: { id: true },
    });

    if (!category) throw new BadRequestException('Categoria inválida ou desativada.');
  }

  /** Categorias da rede, para o gestor atribuir e para o dono gerir. */
  managedCategories() {
    return this.db.serviceCategory.findMany({ orderBy: [{ name: 'asc' }, { id: 'asc' }] });
  }

  async createCategory(managerId: string, data: CategoryDto) {
    await this.units.assertOwner(managerId);

    return this.db.serviceCategory.create({ data });
  }

  async updateCategory(managerId: string, id: string, data: CategoryDto) {
    await this.units.assertOwner(managerId);

    const category = await this.db.serviceCategory.findUnique({ where: { id }, select: { id: true } });

    if (!category) throw new NotFoundException('Categoria não encontrada.');

    return this.db.serviceCategory.update({ where: { id }, data });
  }

  async managedProfessionals(managerId: string, unitId: number) {
    const unit = await this.units.managedUnit(managerId, unitId);
    const professionals = await this.db.professional.findMany({
      where: { unitId: unit.id },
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

  /**
   * Muda o profissional de unidade. Exige acesso às duas unidades e nenhuma reserva não cancelada
   * em andamento ou futura (409). As habilitações antigas ficam desabilitadas, sem exclusão.
   */
  async transferProfessional(managerId: string, id: string, unitId: number) {
    const current = await this.db.professional.findUnique({
      where: { id },
      select: { unitId: true },
    });

    if (!current) throw new NotFoundException('Profissional não encontrado.');

    await this.units.assertManaged(managerId, current.unitId);
    await this.units.assertManaged(managerId, unitId);

    return this.db.$transaction(async (tx) => {
      const locked = await this.locks.lockProfessional(tx, id);

      if (!locked) throw new NotFoundException('Profissional não encontrado.');

      const professional = await tx.professional.findUniqueOrThrow({ where: { id } });

      if (professional.unitId === unitId) {
        const services = await tx.professionalService.findMany({
          where: { professionalId: id, enabled: true },
          select: { serviceId: true },
        });

        return { ...professional, serviceIds: services.map(({ serviceId }) => serviceId) };
      }

      const pending = await tx.reservation.count({
        where: {
          professionalId: id,
          status: { not: 'CANCELLED' },
          endAt: { gt: this.clock.now() },
        },
      });

      if (pending)
        throw new ConflictException({
          code: 'PROFESSIONAL_HAS_FUTURE_RESERVATIONS',
          message:
            'O profissional tem reservas futuras nesta unidade. Resolva-as antes de transferir.',
        });

      await tx.professionalService.updateMany({
        where: { professionalId: id },
        data: { enabled: false },
      });

      return {
        ...(await tx.professional.update({ where: { id }, data: { unitId } })),
        serviceIds: [],
      };
    });
  }

  /** Cria (na unidade informada) ou edita um profissional; habilitações só da mesma unidade. */
  async saveProfessional(
    managerId: string,
    data: ProfessionalDto,
    target: { id: string } | { unitId: number },
  ) {
    const { serviceIds, ...profile } = data;
    let unitId: number;

    if ('id' in target) {
      const current = await this.db.professional.findUnique({
        where: { id: target.id },
        select: { unitId: true },
      });

      if (!current) throw new NotFoundException('Profissional não encontrado.');

      await this.units.assertManaged(managerId, current.unitId);
      unitId = current.unitId;
    } else {
      unitId = (await this.units.managedUnit(managerId, target.unitId)).id;
    }

    return this.db.$transaction(async (tx) => {
      const count = await tx.service.count({ where: { id: { in: serviceIds }, unitId } });

      if (count !== serviceIds.length)
        throw new BadRequestException('Há serviços que não existem nesta unidade.');

      let professional: Professional;

      if ('id' in target) {
        // Serializa edições simultâneas antes de substituir as habilitações.
        const locked = await this.locks.lockProfessional(tx, target.id);

        if (!locked) throw new NotFoundException('Profissional não encontrado.');

        professional = await tx.professional.update({ where: { id: target.id }, data: profile });
      } else {
        professional = await tx.professional.create({ data: { ...profile, unitId } });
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
