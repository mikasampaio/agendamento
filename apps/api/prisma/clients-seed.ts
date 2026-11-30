import { hashPassword } from '../src/auth/security/password';
import { localDate, localDateTimeToUtc } from '../src/availability/availability-rules';
import type { PrismaClient } from '../src/generated/prisma/client';
import { SEED_UNIT_ID } from './catalog-seed';

const TZ = 'America/Sao_Paulo';

/** Senha compartilhada das contas de cliente do seed (local, pública, só desenvolvimento). */
export const SEED_CLIENT_PASSWORD = 'Cliente-local-2026!';

const SERVICE = {
  classic: '10000000-0000-4000-8000-000000000001',
  beard: '10000000-0000-4000-8000-000000000002',
  combo: '10000000-0000-4000-8000-000000000003',
};
const PRO = {
  andre: '20000000-0000-4000-8000-000000000001',
  bruna: '20000000-0000-4000-8000-000000000002',
  caio: '20000000-0000-4000-8000-000000000003',
};

const clients = [
  {
    id: '40000000-0000-4000-8000-000000000001',
    name: 'João Pedro Alves',
    email: 'joao.alves@example.com',
    phone: '11988771234',
    birthDate: '1992-03-14',
    notes: 'Prefere horário no fim da tarde. Sempre corte e barba.',
  },
  {
    id: '40000000-0000-4000-8000-000000000002',
    name: 'Mariana Figueiredo',
    email: 'mariana.figueiredo@example.com',
    phone: '11996624410',
    birthDate: '1988-11-02',
  },
  {
    id: '40000000-0000-4000-8000-000000000003',
    name: 'Rafael Teixeira',
    email: 'rafael.teixeira@example.com',
    phone: '11991230055',
  },
  {
    id: '40000000-0000-4000-8000-000000000004',
    name: 'Camila Nogueira',
    email: 'camila.nogueira@example.com',
    phone: '11987452210',
    notes: 'Cliente desde a inauguração.',
  },
  {
    id: '40000000-0000-4000-8000-000000000005',
    name: 'Bruno Carvalho',
    email: 'bruno.carvalho@example.com',
    phone: '11993348800',
  },
  {
    id: '40000000-0000-4000-8000-000000000006',
    name: 'Larissa Mendes',
    email: 'larissa.mendes@example.com',
    phone: '11982217766',
    birthDate: '1995-06-21',
  },
  {
    id: '40000000-0000-4000-8000-000000000007',
    name: 'Felipe Araújo',
    email: 'felipe.araujo@example.com',
    phone: '11990028844',
  },
  {
    id: '40000000-0000-4000-8000-000000000008',
    name: 'Patrícia Gomes',
    email: 'patricia.gomes@example.com',
    phone: '11984451199',
  },
];

/** Data civil (YYYY-MM-DD) no fuso da unidade deslocada por `offsetDays` a partir de hoje. */
const civil = (offsetDays: number) => localDate(new Date(Date.now() + offsetDays * 86_400_000), TZ);

const reservations = [
  // Concluídos de hoje: alimentam o "ganho do dia" e os serviços mais procurados.
  {
    id: '50000000-0000-4000-8000-000000000001',
    client: 0,
    service: 'combo',
    pro: 'andre',
    offset: 0,
    hour: 10,
    status: 'COMPLETED',
  },
  {
    id: '50000000-0000-4000-8000-000000000002',
    client: 1,
    service: 'classic',
    pro: 'andre',
    offset: 0,
    hour: 11,
    status: 'COMPLETED',
  },
  {
    id: '50000000-0000-4000-8000-000000000003',
    client: 4,
    service: 'classic',
    pro: 'bruna',
    offset: 0,
    hour: 14,
    status: 'COMPLETED',
  },
  {
    id: '50000000-0000-4000-8000-000000000004',
    client: 3,
    service: 'beard',
    pro: 'caio',
    offset: 0,
    hour: 15,
    status: 'COMPLETED',
  },
  // Histórico de atendimentos passados.
  {
    id: '50000000-0000-4000-8000-000000000005',
    client: 0,
    service: 'classic',
    pro: 'andre',
    offset: -2,
    hour: 17,
    status: 'COMPLETED',
  },
  {
    id: '50000000-0000-4000-8000-000000000006',
    client: 0,
    service: 'beard',
    pro: 'caio',
    offset: -7,
    hour: 16,
    status: 'COMPLETED',
  },
  {
    id: '50000000-0000-4000-8000-000000000007',
    client: 5,
    service: 'combo',
    pro: 'bruna',
    offset: -3,
    hour: 10,
    status: 'COMPLETED',
  },
  // Próximos confirmados: aparecem na agenda.
  {
    id: '50000000-0000-4000-8000-000000000008',
    client: 0,
    service: 'combo',
    pro: 'andre',
    offset: 2,
    hour: 10,
    status: 'CONFIRMED',
  },
  {
    id: '50000000-0000-4000-8000-000000000009',
    client: 1,
    service: 'classic',
    pro: 'bruna',
    offset: 1,
    hour: 11,
    status: 'CONFIRMED',
  },
] as const;

const payments = [
  {
    id: '60000000-0000-4000-8000-000000000001',
    client: 0,
    amountCents: 7500,
    method: 'PIX',
    offset: -7,
    note: 'Corte e barba',
  },
  {
    id: '60000000-0000-4000-8000-000000000002',
    client: 0,
    amountCents: 4500,
    method: 'CASH',
    offset: -2,
    note: 'Corte',
  },
  {
    id: '60000000-0000-4000-8000-000000000003',
    client: 3,
    amountCents: 3500,
    method: 'CARD',
    offset: 0,
    note: null,
  },
] as const;

/** Clientes realistas com histórico de atendimentos e pagamentos (idempotente, por IDs fixos). */
export async function seedClients(db: PrismaClient, managerId: string) {
  const unit = await db.establishment.findUniqueOrThrow({
    where: { id: SEED_UNIT_ID },
    select: { name: true, address: true },
  });
  const passwordHash = await hashPassword(SEED_CLIENT_PASSWORD);

  for (const client of clients) {
    await db.user.upsert({
      where: { email: client.email },
      update: {},
      create: {
        id: client.id,
        name: client.name,
        email: client.email,
        phone: client.phone,
        role: 'CLIENT',
        passwordHash,
        birthDate: client.birthDate ? new Date(`${client.birthDate}T00:00:00.000Z`) : null,
        notes: client.notes ?? null,
      },
    });
  }

  const services = Object.fromEntries(
    (
      await db.service.findMany({
        where: { id: { in: Object.values(SERVICE) } },
        select: { id: true, name: true, priceCents: true, durationMinutes: true },
      })
    ).map((service) => [service.id, service]),
  );

  for (const reservation of reservations) {
    const service = services[SERVICE[reservation.service]];
    const startAt = localDateTimeToUtc(civil(reservation.offset), reservation.hour * 60, TZ);
    const endAt = new Date(startAt.getTime() + service.durationMinutes * 60_000);

    await db.reservation.upsert({
      where: { id: reservation.id },
      update: { startAt, endAt, status: reservation.status },
      create: {
        id: reservation.id,
        clientId: clients[reservation.client].id,
        serviceId: service.id,
        professionalId: PRO[reservation.pro],
        startAt,
        endAt,
        status: reservation.status,
        unitId: SEED_UNIT_ID,
        unitName: unit.name,
        unitAddress: unit.address,
        serviceName: service.name,
        priceCents: service.priceCents,
        durationMinutes: service.durationMinutes,
      },
    });
  }

  for (const payment of payments) {
    await db.clientPayment.upsert({
      where: { id: payment.id },
      update: {},
      create: {
        id: payment.id,
        clientId: clients[payment.client].id,
        amountCents: payment.amountCents,
        method: payment.method,
        paidOn: new Date(`${civil(payment.offset)}T00:00:00.000Z`),
        note: payment.note,
        createdByUserId: managerId,
      },
    });
  }
}
