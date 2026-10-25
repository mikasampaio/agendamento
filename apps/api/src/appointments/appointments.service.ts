import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { digest } from '../auth/security/crypto';
import { AvailabilityService } from '../availability/availability.service';
import { AvailabilityClock } from '../availability/availability-clock';
import {
  localDate,
  localDateTimeToUtc,
  localMinute,
  minuteToTime,
  parseDate,
} from '../availability/availability-rules';
import { Database } from '../database';
import { Prisma } from '../generated/prisma/client';
import {
  AppointmentListQueryDto,
  CreateAppointmentDto,
  ManagementAgendaQueryDto,
} from './dto/appointment.dto';

const CREATE_OPERATION = 'CREATE_APPOINTMENT';
const reservationSelection = {
  id: true,
  serviceId: true,
  clientId: true,
  startAt: true,
  endAt: true,
  status: true,
  serviceName: true,
  priceCents: true,
  durationMinutes: true,
  createdAt: true,
  professional: { select: { id: true, name: true } },
  client: { select: { id: true, name: true, phone: true, email: true } },
  events: {
    select: { id: true, type: true, createdAt: true, actorUserId: true },
    orderBy: { createdAt: 'asc' as const },
  },
} as const;

type ReservationResult = Prisma.ReservationGetPayload<{ select: typeof reservationSelection }>;

@Injectable()
export class AppointmentsService {
  constructor(
    private readonly db: Database,
    private readonly availability: AvailabilityService,
    private readonly clock: AvailabilityClock,
  ) {}

  async create(clientId: string, idempotencyKey: string, data: CreateAppointmentDto) {
    const startAt = new Date(data.startAt);
    const requestHash = digest(
      JSON.stringify({
        serviceId: data.serviceId,
        professionalId: data.professionalId,
        startAt: startAt.toISOString(),
        expectedServiceName: data.expectedServiceName,
        expectedPriceCents: data.expectedPriceCents,
        expectedDurationMinutes: data.expectedDurationMinutes,
      }),
    );

    try {
      const reservationId = await this.db.$transaction(
        async (tx) => {
          const client = await tx.$queryRaw<
            { id: string }[]
          >`SELECT id FROM "User" WHERE id = ${clientId}::uuid AND role = 'CLIENT' FOR UPDATE`;

          if (!client.length) throw new NotFoundException('Cliente não encontrado.');

          const existing = await tx.idempotencyRecord.findUnique({
            where: {
              userId_operation_key: {
                userId: clientId,
                operation: CREATE_OPERATION,
                key: idempotencyKey,
              },
            },
            select: { requestHash: true, reservationId: true },
          });

          if (existing) {
            if (existing.requestHash !== requestHash)
              throw new ConflictException({
                code: 'IDEMPOTENCY_KEY_REUSED',
                message: 'Esta chave de idempotência já foi usada para outro agendamento.',
              });

            return existing.reservationId;
          }

          const professional = await tx.$queryRaw<
            { id: string }[]
          >`SELECT id FROM "Professional" WHERE id = ${data.professionalId}::uuid FOR UPDATE`;

          if (!professional.length) throw new NotFoundException('Profissional não encontrado.');

          const validated = await this.availability.validateReservation(tx, {
            serviceId: data.serviceId,
            professionalId: data.professionalId,
            startAt,
          });

          if (
            validated.service.name !== data.expectedServiceName ||
            validated.service.priceCents !== data.expectedPriceCents ||
            validated.service.durationMinutes !== data.expectedDurationMinutes
          )
            throw new ConflictException({
              code: 'SERVICE_CHANGED',
              message: 'O serviço mudou durante a revisão. Revise preço e duração novamente.',
            });

          const clientConflict = await tx.reservation.findFirst({
            where: {
              clientId,
              status: { not: 'CANCELLED' },
              startAt: { lt: validated.endAt },
              endAt: { gt: validated.startAt },
            },
            select: { id: true },
          });

          if (clientConflict)
            throw new ConflictException({
              code: 'CLIENT_TIME_CONFLICT',
              message: 'Você já possui outro agendamento nesse intervalo.',
            });

          const created = await tx.reservation.create({
            data: {
              clientId,
              professionalId: data.professionalId,
              serviceId: data.serviceId,
              startAt: validated.startAt,
              endAt: validated.endAt,
              status: 'CONFIRMED',
              serviceName: validated.service.name,
              priceCents: validated.service.priceCents,
              durationMinutes: validated.service.durationMinutes,
            },
            select: { id: true },
          });

          await tx.reservationEvent.create({
            data: {
              reservationId: created.id,
              type: 'CREATED',
              actorUserId: clientId,
            },
          });

          await tx.idempotencyRecord.create({
            data: {
              userId: clientId,
              operation: CREATE_OPERATION,
              key: idempotencyKey,
              requestHash,
              reservationId: created.id,
            },
          });

          return created.id;
        },
        { maxWait: 5_000, timeout: 10_000 },
      );

      const reservation = await this.reservation(reservationId);

      return this.toClientResponse(reservation, await this.timezone());
    } catch (error) {
      if (this.isOverlapConstraint(error))
        throw new ConflictException({
          code: 'SLOT_UNAVAILABLE',
          message: 'Este horário não está mais disponível. Atualize os horários e escolha outro.',
        });

      throw error;
    }
  }

  async attempt(clientId: string, idempotencyKey: string) {
    const record = await this.db.idempotencyRecord.findUnique({
      where: {
        userId_operation_key: {
          userId: clientId,
          operation: CREATE_OPERATION,
          key: idempotencyKey,
        },
      },
      select: { reservation: { select: reservationSelection } },
    });

    if (!record) throw new NotFoundException('Nenhum resultado encontrado para esta tentativa.');

    return this.toClientResponse(record.reservation, await this.timezone());
  }

  async list(clientId: string, query: AppointmentListQueryDto) {
    const now = this.clock.now();
    const reservations = await this.db.reservation.findMany({
      where: {
        clientId,
        ...(query.scope === 'upcoming'
          ? { status: 'CONFIRMED', startAt: { gte: now } }
          : { OR: [{ status: { not: 'CONFIRMED' } }, { startAt: { lt: now } }] }),
      },
      select: reservationSelection,
      orderBy: { startAt: query.scope === 'upcoming' ? 'asc' : 'desc' },
    });

    const timezone = await this.timezone();

    return reservations.map((reservation) => this.toClientResponse(reservation, timezone));
  }

  async detail(clientId: string, id: string) {
    const reservation = await this.db.reservation.findFirst({
      where: { id, clientId },
      select: reservationSelection,
    });

    if (!reservation) throw new NotFoundException('Agendamento não encontrado.');

    return this.toClientResponse(reservation, await this.timezone());
  }

  async dailyAgenda(query: ManagementAgendaQueryDto) {
    if (!parseDate(query.date)) throw new BadRequestException('Data inválida.');

    const establishment = await this.db.establishment.findUnique({
      where: { id: 1 },
      select: { timezone: true },
    });

    if (!establishment) throw new NotFoundException('Estabelecimento ainda não configurado.');

    const dayStart = localDateTimeToUtc(query.date, 0, establishment.timezone);
    const dayEnd = localDateTimeToUtc(query.date, 1440, establishment.timezone);
    const reservations = await this.db.reservation.findMany({
      where: {
        startAt: { gte: dayStart, lt: dayEnd },
        ...(query.professionalId ? { professionalId: query.professionalId } : {}),
      },
      select: reservationSelection,
      orderBy: [{ startAt: 'asc' }, { id: 'asc' }],
    });

    return {
      date: query.date,
      timezone: establishment.timezone,
      appointments: reservations.map((reservation) =>
        this.toManagementResponse(reservation, establishment.timezone),
      ),
    };
  }

  async managementDetail(id: string) {
    const reservation = await this.db.reservation.findUnique({
      where: { id },
      select: reservationSelection,
    });

    if (!reservation) throw new NotFoundException('Agendamento não encontrado.');

    return this.toManagementResponse(reservation, await this.timezone());
  }

  private toClientResponse(reservation: ReservationResult, timezone: string) {
    return {
      id: reservation.id,
      status: reservation.status,
      startAt: reservation.startAt.toISOString(),
      endAt: reservation.endAt.toISOString(),
      createdAt: reservation.createdAt.toISOString(),
      timezone,
      localDate: localDate(reservation.startAt, timezone),
      localTime: minuteToTime(localMinute(reservation.startAt, timezone)),
      service: {
        id: reservation.serviceId,
        name: reservation.serviceName,
        priceCents: reservation.priceCents,
        durationMinutes: reservation.durationMinutes,
      },
      professional: reservation.professional,
    };
  }

  private toManagementResponse(reservation: ReservationResult, timezone: string) {
    return {
      ...this.toClientResponse(reservation, timezone),
      client: reservation.client,
      events: reservation.events.map((event) => ({
        ...event,
        createdAt: event.createdAt.toISOString(),
      })),
    };
  }

  private isOverlapConstraint(error: unknown) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2004')
      return true;

    const message = error instanceof Error ? error.message : '';

    return (
      message.includes('Reservation_professional_no_overlap') ||
      message.includes('Reservation_client_no_overlap')
    );
  }

  private async timezone() {
    const establishment = await this.db.establishment.findUnique({
      where: { id: 1 },
      select: { timezone: true },
    });

    if (!establishment) throw new NotFoundException('Estabelecimento ainda não configurado.');

    return establishment.timezone;
  }

  private async reservation(id: string) {
    return this.db.reservation.findUniqueOrThrow({
      where: { id },
      select: reservationSelection,
    });
  }
}
