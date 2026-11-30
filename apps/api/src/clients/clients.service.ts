import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { token } from '../auth/security/crypto';
import { hashPassword } from '../auth/security/password';
import { localDate } from '../availability/availability-rules';
import { Database } from '../database';
import { Prisma } from '../generated/prisma/client';
import {
  ClientListQueryDto,
  CreateClientDto,
  CreatePaymentDto,
  UpdateClientDto,
} from './dto/client.dto';

const clientRecord = { id: true, name: true, email: true, phone: true, active: true } as const;

/** "YYYY-MM-DD" ↔ Date em meia-noite UTC (datas civis puras: nascimento, dia do pagamento). */
const toDate = (value: string) => new Date(`${value}T00:00:00.000Z`);
const fromDate = (value: Date | null) => (value ? value.toISOString().slice(0, 10) : null);

@Injectable()
export class ClientsService {
  constructor(private readonly db: Database) {}

  async list(query: ClientListQueryDto) {
    const where: Prisma.UserWhereInput = {
      role: 'CLIENT',
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { email: { contains: query.search, mode: 'insensitive' } },
              { phone: { contains: query.search } },
            ],
          }
        : {}),
    };

    const [total, clients] = await this.db.$transaction([
      this.db.user.count({ where }),
      this.db.user.findMany({
        where,
        select: clientRecord,
        orderBy: [{ active: 'desc' }, { name: 'asc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
    ]);

    return { page: query.page, pageSize: query.pageSize, total, clients };
  }

  async create(data: CreateClientDto) {
    try {
      // Sem senha utilizável: o cliente define a dele por "esqueci a senha".
      return await this.db.user.create({
        data: {
          name: data.name,
          email: data.email,
          phone: data.phone,
          birthDate: data.birthDate ? toDate(data.birthDate) : null,
          notes: data.notes ?? null,
          passwordHash: await hashPassword(token()),
          role: 'CLIENT',
        },
        select: clientRecord,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
        throw new ConflictException('Já existe uma conta com esse e-mail.');

      throw error;
    }
  }

  async detail(id: string) {
    const client = await this.db.user.findFirst({
      where: { id, role: 'CLIENT' },
      select: {
        ...clientRecord,
        notes: true,
        birthDate: true,
        createdAt: true,
        payments: {
          select: {
            id: true,
            amountCents: true,
            method: true,
            paidOn: true,
            note: true,
            createdAt: true,
          },
          orderBy: [{ paidOn: 'desc' }, { id: 'desc' }],
        },
      },
    });

    if (!client) throw new NotFoundException('Cliente não encontrado.');

    // Atendimentos concluídos: o "pagamento" derivado de cada serviço realizado (toda a rede).
    const completed = await this.db.reservation.findMany({
      where: { clientId: id, status: 'COMPLETED' },
      select: {
        id: true,
        startAt: true,
        serviceName: true,
        priceCents: true,
        unitName: true,
        unit: { select: { timezone: true } },
      },
      orderBy: { startAt: 'desc' },
    });

    const paidTotalCents = client.payments.reduce((sum, payment) => sum + payment.amountCents, 0);
    const completedTotalCents = completed.reduce((sum, item) => sum + item.priceCents, 0);

    return {
      id: client.id,
      name: client.name,
      email: client.email,
      phone: client.phone,
      active: client.active,
      notes: client.notes,
      birthDate: fromDate(client.birthDate),
      createdAt: client.createdAt.toISOString(),
      payments: client.payments.map((payment) => ({
        id: payment.id,
        amountCents: payment.amountCents,
        method: payment.method,
        paidOn: fromDate(payment.paidOn) as string,
        note: payment.note,
        createdAt: payment.createdAt.toISOString(),
      })),
      completedAppointments: completed.map((item) => ({
        id: item.id,
        date: localDate(item.startAt, item.unit.timezone),
        serviceName: item.serviceName,
        priceCents: item.priceCents,
        unitName: item.unitName,
      })),
      totals: {
        paidTotalCents,
        completedCount: completed.length,
        completedTotalCents,
      },
    };
  }

  async update(id: string, data: UpdateClientDto) {
    const exists = await this.db.user.count({ where: { id, role: 'CLIENT' } });

    if (!exists) throw new NotFoundException('Cliente não encontrado.');

    const values: Prisma.UserUpdateInput = {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.phone !== undefined ? { phone: data.phone } : {}),
      ...(data.email !== undefined ? { email: data.email } : {}),
      ...(data.notes !== undefined ? { notes: data.notes } : {}),
      ...(data.birthDate !== undefined
        ? { birthDate: data.birthDate ? toDate(data.birthDate) : null }
        : {}),
      ...(data.active !== undefined ? { active: data.active } : {}),
    };

    try {
      // Desativar revoga as sessões do cliente para que ele perca o acesso imediatamente.
      return await this.db.$transaction(async (tx) => {
        if (data.active === false) await tx.session.deleteMany({ where: { userId: id } });

        return tx.user.update({ where: { id }, data: values, select: clientRecord });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
        throw new ConflictException('Já existe uma conta com esse e-mail.');

      throw error;
    }
  }

  async createPayment(clientId: string, managerId: string, data: CreatePaymentDto) {
    const exists = await this.db.user.count({ where: { id: clientId, role: 'CLIENT' } });

    if (!exists) throw new NotFoundException('Cliente não encontrado.');

    const payment = await this.db.clientPayment.create({
      data: {
        clientId,
        amountCents: data.amountCents,
        method: data.method,
        paidOn: toDate(data.paidOn),
        note: data.note ?? null,
        createdByUserId: managerId,
      },
      select: {
        id: true,
        amountCents: true,
        method: true,
        paidOn: true,
        note: true,
        createdAt: true,
      },
    });

    return {
      id: payment.id,
      amountCents: payment.amountCents,
      method: payment.method,
      paidOn: fromDate(payment.paidOn) as string,
      note: payment.note,
      createdAt: payment.createdAt.toISOString(),
    };
  }

  async deletePayment(clientId: string, paymentId: string) {
    const { count } = await this.db.clientPayment.deleteMany({
      where: { id: paymentId, clientId },
    });

    if (!count) throw new NotFoundException('Pagamento não encontrado.');

    return { id: paymentId };
  }
}
