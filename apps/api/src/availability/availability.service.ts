import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { applyPromotion } from '../catalog/promotion-pricing';
import { Database } from '../database';
import { DatabaseLocks } from '../database-locks';
import type { Prisma } from '../generated/prisma/client';
import { UnitAccess } from '../units/unit-access';
import { AvailabilityClock } from './availability-clock';
import {
  calculateManagerSlots,
  calculateSlots,
  isIntervalAvailable,
  localDate,
  localDateTimeToUtc,
  localMinute,
  minuteToTime,
  overlaps,
  parseDate,
  timeToMinute,
  usualHours,
  validateIntervals,
} from './availability-rules';
import { AvailabilityConfigurationDto, AvailabilityQueryDto } from './dto/availability.dto';

const MINIMUM_ADVANCE_MINUTES = 60;
const MAXIMUM_ADVANCE_DAYS = 30;

type NormalizedConfiguration = {
  weekly: { weekday: number; intervals: { startMinute: number; endMinute: number }[] }[];
  blocks: {
    date: string;
    startMinute: number;
    endMinute: number;
    reason: string;
  }[];
};

@Injectable()
export class AvailabilityService {
  constructor(
    private readonly db: Database,
    private readonly locks: DatabaseLocks,
    private readonly clock: AvailabilityClock,
    private readonly units: UnitAccess,
  ) {}

  /** Políticas da rede, com "hoje" e data máxima no fuso da unidade. */
  async policy(unitId: number) {
    const { timezone } = await this.units.publicUnit(unitId, { includeInactive: true });
    const now = this.clock.now();

    return {
      timezone,
      minimumAdvanceMinutes: MINIMUM_ADVANCE_MINUTES,
      maximumAdvanceDays: MAXIMUM_ADVANCE_DAYS,
      today: localDate(now, timezone),
      maximumDate: localDate(new Date(now.getTime() + MAXIMUM_ADVANCE_DAYS * 86_400_000), timezone),
    };
  }

  async slots(
    query: AvailabilityQueryDto,
    preserved?: { durationMinutes: number; excludeId: string },
  ) {
    if (!parseDate(query.date)) throw new BadRequestException('Data inválida.');

    const qualification = await this.qualification(this.db, query.serviceId, query.professionalId);
    const { timezone } = qualification.professional.unit;
    const weekday = parseDate(query.date)?.getUTCDay();
    const dayStart = localDateTimeToUtc(query.date, 0, timezone);
    const dayEnd = localDateTimeToUtc(query.date, 1440, timezone);
    const [schedule, blocks, reservations] = await Promise.all([
      this.db.weeklyScheduleInterval.findMany({
        where: { professionalId: query.professionalId, weekday },
        orderBy: { startMinute: 'asc' },
      }),
      this.db.exceptionalBlock.findMany({
        where: { professionalId: query.professionalId, date: new Date(`${query.date}T00:00:00Z`) },
      }),
      this.db.reservation.findMany({
        where: {
          professionalId: query.professionalId,
          ...(preserved ? { id: { not: preserved.excludeId } } : {}),
          status: { not: 'CANCELLED' },
          startAt: { lt: dayEnd },
          endAt: { gt: dayStart },
        },
        select: { startAt: true, endAt: true },
      }),
    ]);

    const durationMinutes = preserved?.durationMinutes ?? qualification.service.durationMinutes;
    const slots = calculateSlots({
      date: query.date,
      timezone,
      durationMinutes,
      schedule,
      blocks,
      reservations,
      now: this.clock.now(),
      minimumAdvanceMinutes: MINIMUM_ADVANCE_MINUTES,
      maximumAdvanceDays: MAXIMUM_ADVANCE_DAYS,
    });

    // Reagendamento mantém o preço confirmado; só a reserva nova recebe o preço da data.
    const pricing = preserved
      ? null
      : await this.pricing(this.db, query.serviceId, qualification.service.priceCents, query.date);

    return {
      date: query.date,
      timezone,
      serviceId: query.serviceId,
      professionalId: query.professionalId,
      durationMinutes,
      pricing,
      slots,
    };
  }

  /**
   * Nova faixa de uma reserva existente (ajuste de duração pelo gestor). Ignora o expediente,
   * como os encaixes, mas recusa atravessar o dia local, bloqueios e outras reservas.
   */
  async validateResize(
    tx: Prisma.TransactionClient,
    input: { id: string; professionalId: string; startAt: Date; endAt: Date },
  ) {
    const { timezone } = (
      await tx.professional.findUniqueOrThrow({
        where: { id: input.professionalId },
        select: { unit: { select: { timezone: true } } },
      })
    ).unit;
    const date = localDate(input.startAt, timezone);
    const startMinute = localMinute(input.startAt, timezone);
    const endMinute =
      startMinute + Math.round((input.endAt.getTime() - input.startAt.getTime()) / 60_000);

    if (endMinute > 1440)
      throw new ConflictException({
        code: 'SLOT_UNAVAILABLE',
        message: 'A duração não pode passar da meia-noite.',
      });

    const [blocks, reservations] = await Promise.all([
      tx.exceptionalBlock.findMany({
        where: { professionalId: input.professionalId, date: new Date(`${date}T00:00:00Z`) },
      }),
      tx.reservation.findMany({
        where: {
          id: { not: input.id },
          professionalId: input.professionalId,
          status: { not: 'CANCELLED' },
          startAt: { lt: input.endAt },
          endAt: { gt: input.startAt },
        },
        select: { startAt: true, endAt: true },
      }),
    ]);

    const available = isIntervalAvailable({
      localInterval: { startMinute, endMinute },
      startAt: input.startAt,
      endAt: input.endAt,
      schedule: [],
      blocks,
      reservations,
      ignoreSchedule: true,
    });

    if (!available)
      throw new ConflictException({
        code: 'SLOT_UNAVAILABLE',
        message: 'A nova duração encosta em outro agendamento ou bloqueio.',
      });
  }

  /**
   * Horários para o gestor criar reserva manual: o dia inteiro, classificando cada início como
   * expediente, horário habitual (dia de folga) ou encaixe. Bloqueios, conflitos e a janela de
   * antecedência continuam valendo; a confirmação revalida tudo.
   */
  async managementSlots(managerId: string, query: AvailabilityQueryDto) {
    if (!parseDate(query.date)) throw new BadRequestException('Data inválida.');

    const qualification = await this.qualification(this.db, query.serviceId, query.professionalId);
    const { timezone } = qualification.professional.unit;

    await this.units.assertManaged(managerId, qualification.professional.unit.id);

    const weekday = parseDate(query.date)?.getUTCDay();
    const dayStart = localDateTimeToUtc(query.date, 0, timezone);
    const dayEnd = localDateTimeToUtc(query.date, 1440, timezone);
    const [week, blocks, reservations] = await Promise.all([
      this.db.weeklyScheduleInterval.findMany({
        where: { professionalId: query.professionalId },
        orderBy: { startMinute: 'asc' },
      }),
      this.db.exceptionalBlock.findMany({
        where: { professionalId: query.professionalId, date: new Date(`${query.date}T00:00:00Z`) },
      }),
      this.db.reservation.findMany({
        where: {
          professionalId: query.professionalId,
          status: { not: 'CANCELLED' },
          startAt: { lt: dayEnd },
          endAt: { gt: dayStart },
        },
        select: { startAt: true, endAt: true },
      }),
    ]);

    const slots = calculateManagerSlots({
      date: query.date,
      timezone,
      durationMinutes: qualification.service.durationMinutes,
      schedule: week.filter((interval) => interval.weekday === weekday),
      usual: usualHours(week),
      blocks,
      reservations,
      now: this.clock.now(),
      minimumAdvanceMinutes: MINIMUM_ADVANCE_MINUTES,
      maximumAdvanceDays: MAXIMUM_ADVANCE_DAYS,
    });

    return {
      date: query.date,
      timezone,
      serviceId: query.serviceId,
      professionalId: query.professionalId,
      durationMinutes: qualification.service.durationMinutes,
      pricing: await this.pricing(
        this.db,
        query.serviceId,
        qualification.service.priceCents,
        query.date,
      ),
      slots,
    };
  }

  /**
   * Preço do serviço para um atendimento na data civil `date` (fuso da unidade): tabela menos a
   * promoção vigente nessa data, se houver. Usado no cálculo de horários e na confirmação.
   */
  async pricing(
    client: Prisma.TransactionClient,
    serviceId: string,
    listPriceCents: number,
    date: string,
  ) {
    const day = new Date(`${date}T00:00:00Z`);
    const promotion = await client.servicePromotion.findFirst({
      where: { serviceId, startDate: { lte: day }, endDate: { gte: day } },
      select: { kind: true, value: true, startDate: true, endDate: true },
    });

    return {
      ...applyPromotion(listPriceCents, promotion),
      promotion: promotion && {
        kind: promotion.kind,
        value: promotion.value,
        startDate: promotion.startDate.toISOString().slice(0, 10),
        endDate: promotion.endDate.toISOString().slice(0, 10),
      },
    };
  }

  async validateReservation(
    tx: Prisma.TransactionClient,
    input: {
      serviceId: string;
      professionalId: string;
      startAt: Date;
      durationMinutes?: number;
      excludeId?: string;
      /** Encaixe do gestor: aceita horário fora do expediente semanal. */
      ignoreSchedule?: boolean;
    },
  ) {
    const qualification = await this.qualification(tx, input.serviceId, input.professionalId);
    const { unit } = qualification.professional;

    const now = this.clock.now();
    const earliest = now.getTime() + MINIMUM_ADVANCE_MINUTES * 60_000;
    const latest = now.getTime() + MAXIMUM_ADVANCE_DAYS * 86_400_000;
    const startAt = input.startAt;
    const durationMinutes = input.durationMinutes ?? qualification.service.durationMinutes;
    const endAt = new Date(startAt.getTime() + durationMinutes * 60_000);
    const date = localDate(startAt, unit.timezone);
    const startMinute = localMinute(startAt, unit.timezone);

    if (
      !Number.isFinite(startAt.getTime()) ||
      startAt.getUTCSeconds() !== 0 ||
      startAt.getUTCMilliseconds() !== 0 ||
      startMinute % 15 !== 0 ||
      startAt.getTime() < earliest ||
      startAt.getTime() > latest
    )
      this.unavailable();

    const weekday = parseDate(date)?.getUTCDay();
    const schedule = await tx.weeklyScheduleInterval.findMany({
      where: { professionalId: input.professionalId, weekday },
    });
    const blocks = await tx.exceptionalBlock.findMany({
      where: { professionalId: input.professionalId, date: new Date(`${date}T00:00:00Z`) },
    });
    const reservations = await tx.reservation.findMany({
      where: {
        professionalId: input.professionalId,
        ...(input.excludeId ? { id: { not: input.excludeId } } : {}),
        status: { not: 'CANCELLED' },
        startAt: { lt: endAt },
        endAt: { gt: startAt },
      },
      select: { startAt: true, endAt: true },
    });
    const available = isIntervalAvailable({
      localInterval: {
        startMinute,
        endMinute: startMinute + durationMinutes,
      },
      startAt,
      endAt,
      schedule,
      blocks,
      reservations,
      ignoreSchedule: input.ignoreSchedule,
    });

    if (!available) this.unavailable();

    const pricing = await this.pricing(
      tx,
      qualification.service.id,
      qualification.service.priceCents,
      date,
    );

    return { ...qualification, unit, startAt, endAt, timezone: unit.timezone, pricing };
  }

  /**
   * Habilitação reservável: serviço, profissional e unidade ativos, com serviço e profissional da
   * mesma unidade. O fuso usado nos cálculos é o da unidade do profissional.
   */
  private async qualification(
    client: Prisma.TransactionClient,
    serviceId: string,
    professionalId: string,
  ) {
    const qualification = await client.professionalService.findFirst({
      where: {
        serviceId,
        professionalId,
        enabled: true,
        service: { active: true },
        professional: { active: true, unit: { active: true } },
      },
      select: {
        service: {
          select: { id: true, name: true, priceCents: true, durationMinutes: true, unitId: true },
        },
        professional: {
          select: {
            id: true,
            name: true,
            unit: { select: { id: true, name: true, address: true, timezone: true } },
          },
        },
      },
    });

    if (!qualification || qualification.service.unitId !== qualification.professional.unit.id)
      throw new NotFoundException('Seleção indisponível. Atualize o catálogo.');

    return qualification;
  }

  /** Expediente semanal público do profissional (sem bloqueios) e se está atendendo agora. */
  async schedule(professionalId: string) {
    const professional = await this.db.professional.findFirst({
      where: { id: professionalId, active: true, unit: { active: true } },
      select: { id: true, unit: { select: { timezone: true } } },
    });

    if (!professional) throw new NotFoundException('Profissional não encontrado.');

    const now = this.clock.now();
    const timezone = professional.unit.timezone;
    const today = localDate(now, timezone);
    const weekday = parseDate(today)?.getUTCDay();
    const minuteNow = localMinute(now, timezone);

    const [weeklyIntervals, blocks] = await Promise.all([
      this.db.weeklyScheduleInterval.findMany({
        where: { professionalId },
        orderBy: [{ weekday: 'asc' }, { startMinute: 'asc' }],
      }),
      this.db.exceptionalBlock.findMany({
        where: { professionalId, date: new Date(`${today}T00:00:00Z`) },
        select: { startMinute: true, endMinute: true },
      }),
    ]);

    // Atendendo agora: dentro de um intervalo de hoje e fora de bloqueios (início incluso, fim exclusivo).
    const working = weeklyIntervals.some(
      (interval) =>
        interval.weekday === weekday &&
        interval.startMinute <= minuteNow &&
        minuteNow < interval.endMinute,
    );
    const blocked = blocks.some(
      (block) => block.startMinute <= minuteNow && minuteNow < block.endMinute,
    );

    return {
      openNow: working && !blocked,
      weekly: Array.from({ length: 7 }, (_, day) => ({
        weekday: day,
        intervals: weeklyIntervals
          .filter((interval) => interval.weekday === day)
          .map((interval) => ({
            start: minuteToTime(interval.startMinute),
            end: minuteToTime(interval.endMinute),
          })),
      })),
    };
  }

  async configuration(managerId: string, professionalId: string) {
    await this.professional(managerId, professionalId);

    const [weeklyIntervals, blocks] = await Promise.all([
      this.db.weeklyScheduleInterval.findMany({
        where: { professionalId },
        orderBy: [{ weekday: 'asc' }, { startMinute: 'asc' }],
      }),
      this.db.exceptionalBlock.findMany({
        where: { professionalId },
        orderBy: [{ date: 'asc' }, { startMinute: 'asc' }],
      }),
    ]);

    return {
      weekly: Array.from({ length: 7 }, (_, weekday) => ({
        weekday,
        intervals: weeklyIntervals
          .filter((interval) => interval.weekday === weekday)
          .map((interval) => ({
            start: minuteToTime(interval.startMinute),
            end: minuteToTime(interval.endMinute),
          })),
      })),
      blocks: blocks.map((block) => ({
        date: block.date.toISOString().slice(0, 10),
        start: minuteToTime(block.startMinute),
        end: minuteToTime(block.endMinute),
        reason: block.reason,
      })),
    };
  }

  async updateConfiguration(
    managerId: string,
    professionalId: string,
    data: AvailabilityConfigurationDto,
  ) {
    const normalized = this.normalize(data);
    const { timezone } = (await this.professional(managerId, professionalId)).unit;

    await this.db.$transaction(async (tx) => {
      const locked = await this.locks.lockProfessional(tx, professionalId);

      if (!locked) throw new NotFoundException('Profissional não encontrado.');

      const reservations = await tx.reservation.findMany({
        where: {
          professionalId,
          status: { not: 'CANCELLED' },
          startAt: { gte: this.clock.now() },
        },
        select: { id: true, startAt: true, endAt: true },
        orderBy: { startAt: 'asc' },
      });
      const conflicts = reservations.filter(
        (reservation) => !this.fitsConfiguration(reservation, normalized, timezone),
      );

      if (conflicts.length)
        throw new ConflictException({
          message: 'A configuração conflita com reservas futuras.',
          conflicts: conflicts.map((conflict) => ({
            id: conflict.id,
            startAt: conflict.startAt.toISOString(),
            endAt: conflict.endAt.toISOString(),
          })),
        });

      await tx.weeklyScheduleInterval.deleteMany({ where: { professionalId } });
      await tx.exceptionalBlock.deleteMany({ where: { professionalId } });

      await tx.weeklyScheduleInterval.createMany({
        data: normalized.weekly.flatMap(({ weekday, intervals }) =>
          intervals.map((interval) => ({ professionalId, weekday, ...interval })),
        ),
      });
      await tx.exceptionalBlock.createMany({
        data: normalized.blocks.map((block) => ({
          professionalId,
          date: new Date(`${block.date}T00:00:00Z`),
          startMinute: block.startMinute,
          endMinute: block.endMinute,
          reason: block.reason,
        })),
      });
    });

    return this.configuration(managerId, professionalId);
  }

  /**
   * Novo fuso da unidade: rejeita (409) se alguma reserva futura não cancelada de seus profissionais
   * deixar de caber no expediente ou cair em bloqueio. O chamador já bloqueou a unidade e os
   * profissionais (DatabaseLocks.lockUnitProfessionals) na mesma transação.
   */
  async assertTimezoneFits(tx: Prisma.TransactionClient, unitId: number, timezone: string) {
    const professionals = await tx.professional.findMany({
      where: { unitId },
      select: {
        id: true,
        schedule: { select: { weekday: true, startMinute: true, endMinute: true } },
        blocks: { select: { date: true, startMinute: true, endMinute: true, reason: true } },
      },
    });
    const reservations = await tx.reservation.findMany({
      where: {
        professionalId: { in: professionals.map((professional) => professional.id) },
        status: { not: 'CANCELLED' },
        startAt: { gte: this.clock.now() },
      },
      select: { id: true, professionalId: true, startAt: true, endAt: true },
      orderBy: { startAt: 'asc' },
    });
    const configurations = new Map(
      professionals.map((professional) => [
        professional.id,
        {
          weekly: Array.from({ length: 7 }, (_, weekday) => ({
            weekday,
            intervals: professional.schedule.filter((interval) => interval.weekday === weekday),
          })),
          blocks: professional.blocks.map((block) => ({
            ...block,
            date: block.date.toISOString().slice(0, 10),
          })),
        } satisfies NormalizedConfiguration,
      ]),
    );
    const conflicts = reservations.filter((reservation) => {
      const configuration = configurations.get(reservation.professionalId);

      return !configuration || !this.fitsConfiguration(reservation, configuration, timezone);
    });

    if (conflicts.length)
      throw new ConflictException({
        code: 'TIMEZONE_CONFLICT',
        message: 'O novo fuso deixa reservas futuras fora do expediente.',
        conflicts: conflicts.map((conflict) => ({
          id: conflict.id,
          startAt: conflict.startAt.toISOString(),
          endAt: conflict.endAt.toISOString(),
        })),
      });
  }

  private normalize(data: AvailabilityConfigurationDto): NormalizedConfiguration {
    const weekly = data.weekly.map(({ weekday, intervals }) => {
      const normalized = intervals.map((interval) => this.normalizeInterval(interval));

      if (!validateIntervals(normalized))
        throw new BadRequestException('O expediente possui intervalos inválidos ou sobrepostos.');

      return { weekday, intervals: normalized };
    });
    const blocks = data.blocks.map((block) => ({
      date: block.date,
      ...this.normalizeInterval(block),
      reason: block.reason,
    }));

    for (const block of blocks) {
      if (!parseDate(block.date))
        throw new BadRequestException('Há uma data de bloqueio inválida.');
      if (!validateIntervals([block]))
        throw new BadRequestException('Há um intervalo de bloqueio inválido.');

      if (
        blocks.some(
          (other) => other !== block && other.date === block.date && overlaps(block, other),
        )
      )
        throw new BadRequestException('Há bloqueios sobrepostos na mesma data.');
    }

    return { weekly, blocks };
  }

  private normalizeInterval(interval: { start: string; end: string }) {
    const startMinute = timeToMinute(interval.start);
    const endMinute = timeToMinute(interval.end);

    if (startMinute === null || endMinute === null)
      throw new BadRequestException('Horário inválido.');

    return { startMinute, endMinute };
  }

  private fitsConfiguration(
    reservation: { startAt: Date; endAt: Date },
    configuration: NormalizedConfiguration,
    timezone: string,
  ) {
    const date = localDate(reservation.startAt, timezone);

    if (localDate(reservation.endAt, timezone) !== date) return false;

    const interval = {
      startMinute: localMinute(reservation.startAt, timezone),
      endMinute: localMinute(reservation.endAt, timezone),
    };
    const weekday = parseDate(date)?.getUTCDay();
    const working = configuration.weekly
      .find((day) => day.weekday === weekday)
      ?.intervals.some(
        (workingInterval) =>
          interval.startMinute >= workingInterval.startMinute &&
          interval.endMinute <= workingInterval.endMinute,
      );

    if (!working) return false;

    return !configuration.blocks.some((block) => block.date === date && overlaps(interval, block));
  }

  /** Profissional de uma unidade que o gestor pode gerir. */
  private async professional(managerId: string, id: string) {
    const professional = await this.db.professional.findUnique({
      where: { id },
      select: { id: true, unit: { select: { id: true, timezone: true } } },
    });

    if (!professional) throw new NotFoundException('Profissional não encontrado.');

    await this.units.assertManaged(managerId, professional.unit.id);

    return professional;
  }

  private unavailable(): never {
    throw new ConflictException({
      code: 'SLOT_UNAVAILABLE',
      message: 'Este horário não está mais disponível. Atualize os horários e escolha outro.',
    });
  }
}
