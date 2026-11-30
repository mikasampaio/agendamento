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
import { DatabaseLocks } from '../database-locks';
import { Prisma } from '../generated/prisma/client';
import { UnitAccess } from '../units/unit-access';
import {
  AppointmentListQueryDto,
  AttentionQueryDto,
  CreateAppointmentDto,
  FinishAppointmentDto,
  ManagementAgendaQueryDto,
  ManualAppointmentDto,
  OverviewQueryDto,
} from './dto/appointment.dto';

const CREATE_OPERATION = 'CREATE_APPOINTMENT';
const reservationSelection = {
  id: true,
  serviceId: true,
  clientId: true,
  walkInName: true,
  walkInPhone: true,
  service: { select: { active: true } },
  startAt: true,
  endAt: true,
  status: true,
  unitId: true,
  unitName: true,
  unitAddress: true,
  unit: { select: { timezone: true } },
  serviceName: true,
  priceCents: true,
  discountCents: true,
  durationMinutes: true,
  createdAt: true,
  professional: { select: { id: true, name: true, active: true } },
  client: { select: { id: true, name: true, phone: true, email: true } },
  events: {
    select: {
      id: true,
      type: true,
      createdAt: true,
      actorUserId: true,
      reason: true,
      previousStatus: true,
      newStatus: true,
      actorUser: { select: { name: true, role: true } },
      previousStartAt: true,
      previousEndAt: true,
      newStartAt: true,
      newEndAt: true,
    },
    orderBy: { createdAt: 'asc' as const },
  },
} as const;

const summarySelection = {
  ...reservationSelection,
  walkInPhone: false,
  events: false,
  client: { select: { id: true, name: true } },
} as const;

type ReservationSummary = Prisma.ReservationGetPayload<{ select: typeof summarySelection }>;

type ReservationResult = Prisma.ReservationGetPayload<{ select: typeof reservationSelection }>;

@Injectable()
export class AppointmentsService {
  constructor(
    private readonly db: Database,
    private readonly locks: DatabaseLocks,
    private readonly availability: AvailabilityService,
    private readonly clock: AvailabilityClock,
    private readonly units: UnitAccess,
  ) {}

  manualCreate(actorId: string, key: string, data: ManualAppointmentDto) {
    const clientId = data.customer.kind === 'REGISTERED' ? data.customer.clientId : null;
    const walkIn =
      data.customer.kind === 'WALK_IN'
        ? { name: data.customer.name, phone: data.customer.phone }
        : null;

    return this.create(clientId, key, data, { actorId, walkIn });
  }

  async create(
    clientId: string | null,
    idempotencyKey: string,
    data: CreateAppointmentDto,
    management?: { actorId: string; walkIn: { name: string; phone: string } | null },
  ) {
    const actorId = management?.actorId ?? clientId;

    if (!actorId) throw new BadRequestException('Cliente obrigatório.');

    const operation = management ? 'MANUAL_CREATE_APPOINTMENT' : CREATE_OPERATION;
    const startAt = new Date(data.startAt);
    const requestHash = digest(
      JSON.stringify({
        ...(management ? { clientId, walkIn: management.walkIn } : {}),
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
          await this.locks.lockUser(tx, actorId);

          const existing = await tx.idempotencyRecord.findUnique({
            where: {
              userId_operation_key: {
                userId: actorId,
                operation,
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

          if (clientId) {
            const clientExists = await this.locks.lockClient(tx, clientId);

            if (!clientExists) throw new NotFoundException('Cliente cadastrado não encontrado.');
          }

          const professionalExists = await this.locks.lockProfessional(tx, data.professionalId);

          if (!professionalExists) throw new NotFoundException('Profissional não encontrado.');

          const validated = await this.availability.validateReservation(tx, {
            serviceId: data.serviceId,
            professionalId: data.professionalId,
            startAt,
            // Gestor pode registrar encaixe/hora extra fora do expediente; o app do cliente não.
            ignoreSchedule: Boolean(management),
          });

          // Criação manual só na unidade do gestor (unidade derivada do profissional).
          if (management) await this.units.assertManaged(management.actorId, validated.unit.id);

          if (
            validated.service.name !== data.expectedServiceName ||
            validated.pricing.priceCents !== data.expectedPriceCents ||
            validated.service.durationMinutes !== data.expectedDurationMinutes
          )
            throw new ConflictException({
              code: 'SERVICE_CHANGED',
              message:
                'O serviço ou a promoção mudou durante a revisão. Revise preço e duração novamente.',
            });

          const clientConflict = clientId
            ? await tx.reservation.findFirst({
                where: {
                  clientId,
                  status: { not: 'CANCELLED' },
                  startAt: { lt: validated.endAt },
                  endAt: { gt: validated.startAt },
                },
                select: { id: true },
              })
            : null;

          if (clientConflict)
            throw new ConflictException({
              code: 'CLIENT_TIME_CONFLICT',
              message: 'Você já possui outro agendamento nesse intervalo.',
            });

          const created = await tx.reservation.create({
            data: {
              clientId,
              walkInName: management?.walkIn?.name,
              walkInPhone: management?.walkIn?.phone,
              professionalId: data.professionalId,
              serviceId: data.serviceId,
              unitId: validated.unit.id,
              unitName: validated.unit.name,
              unitAddress: validated.unit.address,
              startAt: validated.startAt,
              endAt: validated.endAt,
              status: 'CONFIRMED',
              serviceName: validated.service.name,
              priceCents: validated.pricing.priceCents,
              discountCents: validated.pricing.discountCents,
              durationMinutes: validated.service.durationMinutes,
            },
            select: { id: true },
          });

          await tx.reservationEvent.create({
            data: {
              reservationId: created.id,
              type: 'CREATED',
              actorUserId: actorId,
              newStatus: 'CONFIRMED',
            },
          });

          const manualResult = management
            ? this.toManagementResponse(
                await tx.reservation.findUniqueOrThrow({
                  where: { id: created.id },
                  select: reservationSelection,
                }),
              )
            : undefined;

          await tx.idempotencyRecord.create({
            data: {
              userId: actorId,
              operation,
              key: idempotencyKey,
              requestHash,
              reservationId: created.id,
              result: manualResult,
            },
          });

          return created.id;
        },
        { maxWait: 5_000, timeout: 10_000 },
      );

      if (management) {
        const record = await this.db.idempotencyRecord.findUniqueOrThrow({
          where: { userId_operation_key: { userId: actorId, operation, key: idempotencyKey } },
        });

        return record.result;
      }

      const reservation = await this.reservation(reservationId);

      return this.toClientResponse(reservation);
    } catch (error) {
      if (this.isOverlapConstraint(error))
        throw new ConflictException({
          code: 'SLOT_UNAVAILABLE',
          message: 'Este horário não está mais disponível. Atualize os horários e escolha outro.',
        });

      throw error;
    }
  }

  async change(
    actorId: string,
    manager: boolean,
    id: string,
    key: string,
    action: 'cancel' | 'reschedule' | 'finish',
    data: { reason?: string; startAt?: string; status?: 'COMPLETED' | 'NO_SHOW' },
  ) {
    if (manager && action !== 'finish' && !data.reason)
      throw new BadRequestException('Informe o motivo da alteração.');

    const operation =
      action === 'finish'
        ? 'FINISH_APPOINTMENT'
        : action === 'cancel'
          ? 'CANCEL_APPOINTMENT'
          : 'RESCHEDULE_APPOINTMENT';
    const startAt = data.startAt ? new Date(data.startAt) : undefined;
    const requestHash = digest(
      JSON.stringify({
        id,
        reason: data.reason ?? null,
        startAt: startAt?.toISOString() ?? null,
        ...(action === 'finish' ? { status: data.status } : {}),
      }),
    );

    try {
      return await this.db.$transaction(
        async (tx) => {
          // Serializa as tentativas do autor e mantém a ordem cliente → profissional da criação.
          await this.locks.lockUser(tx, actorId);

          const existing = await tx.idempotencyRecord.findUnique({
            where: { userId_operation_key: { userId: actorId, operation, key } },
          });

          if (existing) {
            if (existing.requestHash !== requestHash)
              throw new ConflictException({
                code: 'IDEMPOTENCY_KEY_REUSED',
                message: 'Esta chave já foi usada com outro conteúdo.',
              });

            return existing.result;
          }

          const original = await tx.reservation.findFirst({
            where: { id, ...(manager ? {} : { clientId: actorId }) },
          });

          if (!original) throw new NotFoundException('Agendamento não encontrado.');

          if (manager) await this.units.assertManaged(actorId, original.unitId);

          if (original.clientId && original.clientId !== actorId) {
            await this.locks.lockUser(tx, original.clientId);
          }

          await this.locks.lockProfessional(tx, original.professionalId);

          const reservation = await tx.reservation.findUniqueOrThrow({ where: { id } });
          const repeatedCancel = action === 'cancel' && reservation.status === 'CANCELLED';

          if (!repeatedCancel) {
            if (action === 'finish') {
              if (!manager || !data.status || reservation.status !== 'CONFIRMED')
                throw new ConflictException({
                  code: 'INVALID_STATUS_TRANSITION',
                  message: 'Somente atendimentos confirmados podem ser encerrados.',
                });
              if (reservation.startAt.getTime() > this.clock.now().getTime())
                throw new ConflictException({
                  code: 'APPOINTMENT_NOT_STARTED',
                  message: 'O atendimento só pode ser encerrado a partir do horário de início.',
                });
            } else {
              this.assertChangeAllowed(reservation, manager);
            }

            let endAt: Date | undefined;

            if (action === 'reschedule') {
              if (!startAt) throw new BadRequestException('Escolha o novo horário.');

              const validated = await this.availability.validateReservation(tx, {
                serviceId: reservation.serviceId,
                professionalId: reservation.professionalId,
                startAt,
                durationMinutes: reservation.durationMinutes,
                excludeId: id,
              });
              endAt = validated.endAt;

              const conflict = await tx.reservation.findFirst({
                where: {
                  id: { not: id },
                  clientId: reservation.clientId,
                  status: { not: 'CANCELLED' },
                  startAt: { lt: endAt },
                  endAt: { gt: startAt },
                },
              });

              if (reservation.clientId && conflict)
                throw new ConflictException({
                  code: 'CLIENT_TIME_CONFLICT',
                  message: 'O cliente já possui outro agendamento nesse intervalo.',
                });
            }

            const moved =
              action === 'reschedule' && startAt?.getTime() !== reservation.startAt.getTime();

            if (action === 'cancel' || action === 'finish' || moved) {
              await tx.reservation.update({
                where: { id },
                data:
                  action === 'finish'
                    ? { status: data.status }
                    : action === 'cancel'
                      ? { status: 'CANCELLED' }
                      : { startAt, endAt },
              });
              await tx.reservationEvent.create({
                data: {
                  reservationId: id,
                  type:
                    action === 'finish' && data.status
                      ? data.status
                      : action === 'cancel'
                        ? 'CANCELLED'
                        : 'RESCHEDULED',
                  previousStatus: reservation.status,
                  newStatus:
                    action === 'finish'
                      ? data.status
                      : action === 'cancel'
                        ? 'CANCELLED'
                        : reservation.status,
                  actorUserId: actorId,
                  reason: data.reason ?? null,
                  previousStartAt: reservation.startAt,
                  previousEndAt: reservation.endAt,
                  newStartAt:
                    action === 'finish'
                      ? reservation.startAt
                      : action === 'reschedule'
                        ? startAt
                        : null,
                  newEndAt:
                    action === 'finish'
                      ? reservation.endAt
                      : action === 'reschedule'
                        ? endAt
                        : null,
                },
              });
            }
          }

          const updated = await tx.reservation.findUniqueOrThrow({
            where: { id },
            select: reservationSelection,
          });
          const result = manager
            ? this.toManagementResponse(updated)
            : this.toClientResponse(updated);

          await tx.idempotencyRecord.create({
            data: { userId: actorId, operation, key, requestHash, reservationId: id, result },
          });

          return result;
        },
        { maxWait: 5_000, timeout: 10_000 },
      );
    } catch (error) {
      if (this.isOverlapConstraint(error))
        throw new ConflictException({
          code: 'SLOT_UNAVAILABLE',
          message: 'Este horário não está mais disponível. A reserva original foi mantida.',
        });

      throw error;
    }
  }

  /**
   * Gestor ajusta a duração de uma reserva confirmada (arrastar a borda na agenda). Mantém início
   * e preço; ignora o expediente (hora extra), mas respeita bloqueios e conflitos. Mesmo padrão de
   * locks e idempotência das demais alterações.
   */
  async resize(actorId: string, id: string, key: string, durationMinutes: number) {
    const operation = 'RESIZE_APPOINTMENT';
    const requestHash = digest(JSON.stringify({ id, durationMinutes }));

    try {
      return await this.db.$transaction(
        async (tx) => {
          await this.locks.lockUser(tx, actorId);

          const existing = await tx.idempotencyRecord.findUnique({
            where: { userId_operation_key: { userId: actorId, operation, key } },
          });

          if (existing) {
            if (existing.requestHash !== requestHash)
              throw new ConflictException({
                code: 'IDEMPOTENCY_KEY_REUSED',
                message: 'Esta chave já foi usada com outro conteúdo.',
              });

            return existing.result;
          }

          const original = await tx.reservation.findUnique({ where: { id } });

          if (!original) throw new NotFoundException('Agendamento não encontrado.');

          await this.units.assertManaged(actorId, original.unitId);

          if (original.clientId && original.clientId !== actorId)
            await this.locks.lockUser(tx, original.clientId);

          await this.locks.lockProfessional(tx, original.professionalId);

          const reservation = await tx.reservation.findUniqueOrThrow({ where: { id } });

          if (reservation.status !== 'CONFIRMED')
            throw new ConflictException({
              code: 'APPOINTMENT_NOT_CONFIRMED',
              message: 'Somente agendamentos confirmados podem ter a duração alterada.',
            });

          if (durationMinutes !== reservation.durationMinutes) {
            const endAt = new Date(reservation.startAt.getTime() + durationMinutes * 60_000);

            await this.availability.validateResize(tx, {
              id,
              professionalId: reservation.professionalId,
              startAt: reservation.startAt,
              endAt,
            });

            if (reservation.clientId) {
              const clientConflict = await tx.reservation.findFirst({
                where: {
                  id: { not: id },
                  clientId: reservation.clientId,
                  status: { not: 'CANCELLED' },
                  startAt: { lt: endAt },
                  endAt: { gt: reservation.startAt },
                },
                select: { id: true },
              });

              if (clientConflict)
                throw new ConflictException({
                  code: 'CLIENT_TIME_CONFLICT',
                  message: 'O cliente já possui outro agendamento nesse intervalo.',
                });
            }

            await tx.reservation.update({ where: { id }, data: { durationMinutes, endAt } });
            await tx.reservationEvent.create({
              data: {
                reservationId: id,
                type: 'DURATION_CHANGED',
                previousStatus: reservation.status,
                newStatus: reservation.status,
                actorUserId: actorId,
                previousStartAt: reservation.startAt,
                previousEndAt: reservation.endAt,
                newStartAt: reservation.startAt,
                newEndAt: endAt,
              },
            });
          }

          const updated = await tx.reservation.findUniqueOrThrow({
            where: { id },
            select: reservationSelection,
          });
          const result = this.toManagementResponse(updated);

          await tx.idempotencyRecord.create({
            data: { userId: actorId, operation, key, requestHash, reservationId: id, result },
          });

          return result;
        },
        { maxWait: 5_000, timeout: 10_000 },
      );
    } catch (error) {
      if (this.isOverlapConstraint(error))
        throw new ConflictException({
          code: 'SLOT_UNAVAILABLE',
          message: 'A nova duração encosta em outro agendamento.',
        });

      throw error;
    }
  }

  async changeSlots(actorId: string, manager: boolean, id: string, date: string) {
    const reservation = await this.db.reservation.findFirst({
      where: { id, ...(manager ? {} : { clientId: actorId }) },
    });

    if (!reservation) throw new NotFoundException('Agendamento não encontrado.');

    if (manager) await this.units.assertManaged(actorId, reservation.unitId);

    this.assertChangeAllowed(reservation, manager);

    return this.availability.slots(
      { serviceId: reservation.serviceId, professionalId: reservation.professionalId, date },
      { durationMinutes: reservation.durationMinutes, excludeId: id },
    );
  }

  private assertChangeAllowed(reservation: { status: string; startAt: Date }, manager: boolean) {
    if (reservation.status !== 'CONFIRMED')
      throw new ConflictException({
        code: 'APPOINTMENT_NOT_CONFIRMED',
        message: 'Somente agendamentos confirmados podem ser alterados.',
      });

    const remaining = reservation.startAt.getTime() - this.clock.now().getTime();

    if (manager ? remaining <= 0 : remaining < 120 * 60_000)
      throw new ConflictException({
        code: 'CHANGE_DEADLINE_EXPIRED',
        message: manager
          ? 'O agendamento já começou.'
          : 'O prazo de 2 horas venceu. Entre em contato com o estabelecimento.',
      });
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

    return this.toClientResponse(record.reservation);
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

    return reservations.map((reservation) => this.toClientResponse(reservation));
  }

  async detail(clientId: string, id: string) {
    const reservation = await this.db.reservation.findFirst({
      where: { id, clientId },
      select: reservationSelection,
    });

    if (!reservation) throw new NotFoundException('Agendamento não encontrado.');

    return this.toClientResponse(reservation);
  }

  async dailyAgenda(managerId: string, query: ManagementAgendaQueryDto) {
    if (!parseDate(query.date)) throw new BadRequestException('Data inválida.');

    const unit = await this.units.managedUnit(managerId, query.unitId);
    const dayStart = localDateTimeToUtc(query.date, 0, unit.timezone);
    const dayEnd = localDateTimeToUtc(query.date, 1440, unit.timezone);
    const where: Prisma.ReservationWhereInput = {
      unitId: unit.id,
      startAt: { gte: dayStart, lt: dayEnd },
      ...(query.professionalId ? { professionalId: query.professionalId } : {}),
      ...(query.status ? { status: query.status } : {}),
    };
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const [total, reservations] = await this.db.$transaction(
      [
        this.db.reservation.count({ where }),
        this.db.reservation.findMany({
          where,
          select: summarySelection,
          orderBy: [{ startAt: 'asc' }, { id: 'asc' }],
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
      ],
      { isolationLevel: 'RepeatableRead' },
    );

    return {
      date: query.date,
      timezone: unit.timezone,
      page,
      pageSize,
      total,
      appointments: reservations.map((reservation) => this.toManagementSummary(reservation)),
    };
  }

  finish(actorId: string, id: string, key: string, data: FinishAppointmentDto) {
    return this.change(actorId, true, id, key, 'finish', data);
  }

  async attention(managerId: string, query: AttentionQueryDto) {
    const unit = await this.units.managedUnit(managerId, query.unitId);
    const where: Prisma.ReservationWhereInput = {
      unitId: unit.id,
      status: 'CONFIRMED',
      startAt: { gt: this.clock.now() },
      OR: [{ service: { active: false } }, { professional: { active: false } }],
    };
    const [total, reservations] = await this.db.$transaction(
      [
        this.db.reservation.count({ where }),
        this.db.reservation.findMany({
          where,
          select: summarySelection,
          orderBy: [{ startAt: 'asc' }, { id: 'asc' }],
          skip: (query.page - 1) * query.pageSize,
          take: query.pageSize,
        }),
      ],
      { isolationLevel: 'RepeatableRead' },
    );
    return {
      page: query.page,
      pageSize: query.pageSize,
      total,
      appointments: reservations.map((reservation) => this.toManagementSummary(reservation)),
    };
  }

  /**
   * Resumo do painel: clientes da rede, faturamento do dia (concluídos) e serviços mais
   * reservados da unidade. "Hoje" e o faturamento usam o fuso da unidade, não o do processo.
   */
  async overview(managerId: string, query: OverviewQueryDto) {
    const unit = await this.units.managedUnit(managerId, query.unitId);
    const dayStart = localDateTimeToUtc(
      localDate(this.clock.now(), unit.timezone),
      0,
      unit.timezone,
    );
    const dayEnd = localDateTimeToUtc(
      localDate(this.clock.now(), unit.timezone),
      1440,
      unit.timezone,
    );

    // Leituras independentes para um resumo; consistência aproximada basta no painel.
    const [clients, revenue, ranking] = await Promise.all([
      this.db.user.count({ where: { role: 'CLIENT', active: true } }),
      this.db.reservation.aggregate({
        _sum: { priceCents: true },
        where: { unitId: unit.id, status: 'COMPLETED', startAt: { gte: dayStart, lt: dayEnd } },
      }),
      this.db.reservation.groupBy({
        by: ['serviceId'],
        where: { unitId: unit.id, status: { not: 'CANCELLED' } },
        _count: { serviceId: true },
        orderBy: { _count: { serviceId: 'desc' } },
        take: 5,
      }),
    ]);

    const names = new Map(
      (
        await this.db.service.findMany({
          where: { id: { in: ranking.map((row) => row.serviceId) } },
          select: { id: true, name: true },
        })
      ).map((service) => [service.id, service.name]),
    );

    return {
      clients,
      revenueTodayCents: revenue._sum.priceCents ?? 0,
      topServices: ranking.map((row) => ({
        serviceId: row.serviceId,
        name: names.get(row.serviceId) ?? '',
        count: row._count.serviceId,
      })),
    };
  }

  async managementDetail(managerId: string, id: string) {
    const reservation = await this.db.reservation.findUnique({
      where: { id },
      select: reservationSelection,
    });

    if (!reservation) throw new NotFoundException('Agendamento não encontrado.');

    await this.units.assertManaged(managerId, reservation.unitId);

    return this.toManagementResponse(reservation);
  }

  /** Horários locais no fuso atual da unidade da reserva. */
  private toClientResponse(reservation: ReservationSummary) {
    const { timezone } = reservation.unit;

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
        discountCents: reservation.discountCents,
        listPriceCents: reservation.priceCents + reservation.discountCents,
        durationMinutes: reservation.durationMinutes,
      },
      professional: { id: reservation.professional.id, name: reservation.professional.name },
      unit: {
        id: reservation.unitId,
        name: reservation.unitName,
        address: reservation.unitAddress,
      },
    };
  }

  private toManagementResponse(reservation: ReservationResult) {
    return {
      ...this.toClientResponse(reservation),
      client: reservation.client,
      walkInContact:
        reservation.walkInName && reservation.walkInPhone
          ? { name: reservation.walkInName, phone: reservation.walkInPhone }
          : null,
      ...this.managementState(reservation),
      events: reservation.events.map((event) => ({
        ...event,
        createdAt: event.createdAt.toISOString(),
        previousStartAt: event.previousStartAt?.toISOString() ?? null,
        previousEndAt: event.previousEndAt?.toISOString() ?? null,
        newStartAt: event.newStartAt?.toISOString() ?? null,
        newEndAt: event.newEndAt?.toISOString() ?? null,
      })),
    };
  }

  private toManagementSummary(reservation: ReservationSummary) {
    return {
      ...this.toClientResponse(reservation),
      client: reservation.client,
      walkInContact: reservation.walkInName ? { name: reservation.walkInName } : null,
      ...this.managementState(reservation),
    };
  }

  private managementState(reservation: ReservationSummary) {
    return {
      catalogWarnings: [
        ...(!reservation.service.active ? ['SERVICE_INACTIVE'] : []),
        ...(!reservation.professional.active ? ['PROFESSIONAL_INACTIVE'] : []),
      ],
      allowedActions: {
        cancel: reservation.status === 'CONFIRMED' && reservation.startAt > this.clock.now(),
        reschedule:
          reservation.status === 'CONFIRMED' &&
          reservation.startAt > this.clock.now() &&
          reservation.service.active &&
          reservation.professional.active,
        finish: reservation.status === 'CONFIRMED' && reservation.startAt <= this.clock.now(),
        resize: reservation.status === 'CONFIRMED',
      },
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

  private async reservation(id: string) {
    return this.db.reservation.findUniqueOrThrow({
      where: { id },
      select: reservationSelection,
    });
  }
}
