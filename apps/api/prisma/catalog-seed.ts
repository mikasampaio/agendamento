import type { PrismaClient } from '../src/generated/prisma/client';

export async function seedCatalog(db: PrismaClient) {
  await db.$transaction(async (tx) => {
    await tx.establishment.upsert({
      where: { id: 1 },
      update: {},
      create: {
        id: 1,
        name: 'Barbearia Aurora',
        address: 'Rua das Palmeiras, 120 — Centro, São Paulo/SP (endereço fictício)',
        phone: '11999990000',
        timezone: 'America/Sao_Paulo',
      },
    });

    const services = [
      {
        id: '10000000-0000-4000-8000-000000000001',
        name: 'Corte clássico',
        description: 'Corte com tesoura e máquina, finalizado conforme seu estilo.',
        priceCents: 4500,
        durationMinutes: 30,
      },
      {
        id: '10000000-0000-4000-8000-000000000002',
        name: 'Barba completa',
        description: 'Desenho da barba com toalha quente e acabamento.',
        priceCents: 3500,
        durationMinutes: 20,
      },
      {
        id: '10000000-0000-4000-8000-000000000003',
        name: 'Corte e barba',
        description: 'Corte completo e cuidado da barba em um atendimento.',
        priceCents: 7500,
        durationMinutes: 50,
      },
    ];

    for (const service of services) {
      await tx.service.upsert({ where: { id: service.id }, update: {}, create: service });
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

      await tx.professional.create({ data: professional });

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
