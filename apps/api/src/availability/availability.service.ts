import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Database } from '../database';
import { DatabaseLocks } from '../database-locks';
import type { Prisma } from '../generated/prisma/client';
import { AvailabilityClock } from './availability-clock';
import {
  calculateSlots,
  isIntervalAvailable,
  localDate,
  localDateTimeToUtc,
  localMinute,
  minuteToTime,
  overlaps,
  parseDate,
  timeToMinute,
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
  ) {}

  async policy() {
    const timezone = await this.timezone();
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

    const [timezone, qualification] = await Promise.all([
      this.timezone(),
      this.db.professionalService.findFirst({
        where: {
          serviceId: query.serviceId,
          professionalId: query.professionalId,
          enabled: true,
          service: { active: true },
          professional: { active: true },
        },
        select: { service: { select: { durationMinutes: true } } },
      }),
    ]);

    if (!qualification) throw new NotFoundException('Seleção indisponível. Atualize o catálogo.');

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

    return {
      date: query.date,
      timezone,
      serviceId: query.serviceId,
      professionalId: query.professionalId,
      durationMinutes,
      slots,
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
    },
  ) {
    const establishment = await tx.establishment.findUnique({
      where: { id: 1 },
      select: { timezone: true },
    });
    const qualification = await tx.professionalService.findFirst({
      where: {
        serviceId: input.serviceId,
        professionalId: input.professionalId,
        enabled: true,
        service: { active: true },
        professional: { active: true },
      },
      select: {
        service: {
          select: { id: true, name: true, priceCents: true, durationMinutes: true },
        },
        professional: { select: { id: true, name: true } },
      },
    });

    if (!establishment) throw new NotFoundException('Estabelecimento ainda não configurado.');
    if (!qualification) throw new NotFoundException('Seleção indisponível. Atualize o catálogo.');

    const now = this.clock.now();
    const earliest = now.getTime() + MINIMUM_ADVANCE_MINUTES * 60_000;
    const latest = now.getTime() + MAXIMUM_ADVANCE_DAYS * 86_400_000;
    const startAt = input.startAt;
    const durationMinutes = input.durationMinutes ?? qualification.service.durationMinutes;
    const endAt = new Date(startAt.getTime() + durationMinutes * 60_000);
    const date = localDate(startAt, establishment.timezone);
    const startMinute = localMinute(startAt, establishment.timezone);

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
    });

    if (!available) this.unavailable();

    return { ...qualification, startAt, endAt, timezone: establishment.timezone };
  }

  async configuration(professionalId: string) {
    await this.professional(professionalId);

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

  async updateConfiguration(professionalId: string, data: AvailabilityConfigurationDto) {
    const normalized = this.normalize(data);
    const timezone = await this.timezone();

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

    return this.configuration(professionalId);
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

  private async professional(id: string) {
    const professional = await this.db.professional.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!professional) throw new NotFoundException('Profissional não encontrado.');

    return professional;
  }

  private async timezone() {
    const establishment = await this.db.establishment.findUnique({
      where: { id: 1 },
      select: { timezone: true },
    });

    if (!establishment) throw new NotFoundException('Estabelecimento ainda não configurado.');

    return establishment.timezone;
  }

  private unavailable(): never {
    throw new ConflictException({
      code: 'SLOT_UNAVAILABLE',
      message: 'Este horário não está mais disponível. Atualize os horários e escolha outro.',
    });
  }
}
