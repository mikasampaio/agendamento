import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { hashPassword } from '../src/auth/security/password';
import { validateConfiguration } from '../src/config/configuration';
import { PrismaClient } from '../src/generated/prisma/client';
import { grantSeedUnit, SEED_UNIT_ID, seedCatalog } from './catalog-seed';

async function seedDemo() {
  const config = validateConfiguration(process.env);
  if (!config.app.demoMode)
    throw new Error('O seed público exige DEMO_MODE=true e banco dedicado.');

  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: config.database.url }) });
  try {
    await db.$transaction(async (tx) => {
      for (const [email, name, role] of [
        ['gestor.demo@barbearia.test', 'Gestor Fictício', 'MANAGER'],
        ['cliente.demo@barbearia.test', 'Cliente Fictício', 'CLIENT'],
        ['outro.demo@barbearia.test', 'Outro Cliente Fictício', 'CLIENT'],
      ] as const) {
        const account = await tx.user.upsert({
          where: { email },
          update: {},
          create: {
            email,
            name,
            role,
            phone: '11000000000',
            passwordHash: await hashPassword('Portfolio-demo-2026!'),
          },
        });
        if (account.role !== role)
          throw new Error('Conta fictícia existente tem outro papel. Não foi promovida.');
      }
    });
    await seedCatalog(db);

    const manager = await db.user.findUniqueOrThrow({
      where: { email: 'gestor.demo@barbearia.test' },
    });

    await grantSeedUnit(db, manager.id);

    const unit = await db.establishment.findUniqueOrThrow({ where: { id: SEED_UNIT_ID } });

    const client = await db.user.findUniqueOrThrow({
      where: { email: 'cliente.demo@barbearia.test' },
    });
    // Historical, explicitly fictional fixture: it never occupies future availability.
    await db.reservation.upsert({
      where: { id: '30000000-0000-4000-8000-000000000001' },
      update: {},
      create: {
        id: '30000000-0000-4000-8000-000000000001',
        clientId: client.id,
        professionalId: '20000000-0000-4000-8000-000000000001',
        serviceId: '10000000-0000-4000-8000-000000000001',
        unitId: unit.id,
        unitName: unit.name,
        unitAddress: unit.address,
        serviceName: 'Corte clássico',
        priceCents: 4500,
        durationMinutes: 30,
        startAt: new Date('2026-01-05T12:00:00Z'),
        endAt: new Date('2026-01-05T12:30:00Z'),
        status: 'CANCELLED',
        createdAt: new Date('2026-01-01T12:00:00Z'),
        events: {
          create: [
            {
              type: 'CREATED',
              actorUserId: client.id,
              newStatus: 'CONFIRMED',
              newStartAt: new Date('2026-01-05T12:00:00Z'),
              newEndAt: new Date('2026-01-05T12:30:00Z'),
              reason: 'Registro fictício criado pelo seed de portfólio.',
              createdAt: new Date('2026-01-01T12:00:00Z'),
            },
            {
              type: 'CANCELLED',
              actorUserId: client.id,
              previousStatus: 'CONFIRMED',
              newStatus: 'CANCELLED',
              previousStartAt: new Date('2026-01-05T12:00:00Z'),
              previousEndAt: new Date('2026-01-05T12:30:00Z'),
              reason: 'Cancelamento fictício para explorar o histórico.',
              createdAt: new Date('2026-01-02T12:00:00Z'),
            },
          ],
        },
      },
    });
    console.log(
      'Demo fictícia somente leitura preparada. Contas e registros existentes preservados.',
    );
  } finally {
    await db.$disconnect();
  }
}
seedDemo().catch(() => {
  console.error('Falha no seed da demo. Confira DEMO_MODE, banco dedicado, papéis e migrações.');
  process.exitCode = 1;
});
