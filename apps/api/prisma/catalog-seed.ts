import type { PrismaClient } from '../src/generated/prisma/client';

/** Unidade criada pelo seed local (a primeira da rede). */
export const SEED_UNIT_ID = 1;

/** Dá ao gestor do seed acesso à unidade do seed, sem alterar atribuições existentes. */
export async function grantSeedUnit(db: PrismaClient, userId: string) {
  await db.managerUnit.upsert({
    where: { userId_unitId: { userId, unitId: SEED_UNIT_ID } },
    update: {},
    create: { userId, unitId: SEED_UNIT_ID },
  });
}

export async function seedCatalog(db: PrismaClient) {
  await db.$transaction(async (tx) => {
    await tx.establishment.upsert({
      where: { id: SEED_UNIT_ID },
      update: {},
      create: {
        id: SEED_UNIT_ID,
        name: 'Barbearia Aurora',
        address: 'Rua das Palmeiras, 120 — Centro, São Paulo/SP — CEP 01001-000',
        postalCode: '01001000',
        street: 'Rua das Palmeiras',
        number: '120',
        neighborhood: 'Centro',
        city: 'São Paulo',
        state: 'SP',
        phone: '11999990000',
        timezone: 'America/Sao_Paulo',
      },
    });

    const categories = [
      { id: '30000000-0000-4000-8000-000000000001', name: 'Corte' },
      { id: '30000000-0000-4000-8000-000000000002', name: 'Barba' },
      { id: '30000000-0000-4000-8000-000000000003', name: 'Combo' },
    ];

    for (const category of categories) {
      await tx.serviceCategory.upsert({
        where: { id: category.id },
        update: {},
        create: category,
      });
    }

    const services = [
      {
        id: '10000000-0000-4000-8000-000000000001',
        name: 'Corte clássico',
        description: 'Corte com tesoura e máquina, finalizado conforme seu estilo.',
        priceCents: 4500,
        durationMinutes: 30,
        categoryId: categories[0].id,
      },
      {
        id: '10000000-0000-4000-8000-000000000002',
        name: 'Barba completa',
        description: 'Desenho da barba com toalha quente e acabamento.',
        priceCents: 3500,
        durationMinutes: 20,
        categoryId: categories[1].id,
      },
      {
        id: '10000000-0000-4000-8000-000000000003',
        name: 'Corte e barba',
        description: 'Corte completo e cuidado da barba em um atendimento.',
        priceCents: 7500,
        durationMinutes: 50,
        categoryId: categories[2].id,
      },
    ];

    for (const service of services) {
      await tx.service.upsert({
        where: { id: service.id },
        update: {},
        create: { ...service, unitId: SEED_UNIT_ID },
      });

      // Preenche a categoria só quando ainda não há uma: backfill de bases anteriores a
      // `categoryId`, sem sobrescrever atribuição feita no painel.
      await tx.service.updateMany({
        where: { id: service.id, categoryId: null },
        data: { categoryId: service.categoryId },
      });
    }

    const professionals = [
      {
        id: '20000000-0000-4000-8000-000000000001',
        name: 'André Lima',
        bio: 'Cortes clássicos e cuidado com a barba.',
        services: [0, 1, 2],
      },
      {
        id: '20000000-0000-4000-8000-000000000002',
        name: 'Bruna Costa',
        bio: 'Cortes modernos, degradês e acabamento preciso.',
        services: [0, 2],
      },
      {
        id: '20000000-0000-4000-8000-000000000003',
        name: 'Caio Santos',
        bio: 'Especialista em desenho e cuidado da barba.',
        services: [1],
      },
    ];

    for (const { services: qualifications, ...professional } of professionals) {
      // Existing professionals keep their edited qualifications, including deliberate removals.
      const exists = await tx.professional.findUnique({ where: { id: professional.id } });

      if (exists) continue;

      await tx.professional.create({ data: { ...professional, unitId: SEED_UNIT_ID } });

      for (const index of qualifications) {
        await tx.professionalService.create({
          data: { professionalId: professional.id, serviceId: services[index].id },
        });
      }
    }

    for (const professional of professionals) {
      const scheduleExists = await tx.weeklyScheduleInterval.count({
        where: { professionalId: professional.id },
      });

      if (scheduleExists) continue;

      await tx.weeklyScheduleInterval.createMany({
        data: [1, 2, 3, 4, 5, 6].flatMap((weekday) => [
          { professionalId: professional.id, weekday, startMinute: 9 * 60, endMinute: 12 * 60 },
          { professionalId: professional.id, weekday, startMinute: 13 * 60, endMinute: 18 * 60 },
        ]),
      });
    }
  });
}
