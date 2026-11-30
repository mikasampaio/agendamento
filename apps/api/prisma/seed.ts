import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { hashPassword } from '../src/auth/security/password';
import { validateConfiguration } from '../src/config/configuration';
import { PrismaClient } from '../src/generated/prisma/client';
import { grantSeedUnit, seedCatalog } from './catalog-seed';
import { seedClients } from './clients-seed';

async function seed() {
  const config = validateConfiguration(process.env);
  if (config.app.production) throw new Error('Seed demonstrativo desabilitado em produção.');
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: config.database.url }) });
  try {
    const passwordHash = await hashPassword('Gestor-local-2026!');
    const user = await db.user.upsert({
      where: { email: 'gestor@barbearia.test' },
      update: {},
      create: {
        email: 'gestor@barbearia.test',
        name: 'Gestor Demonstração',
        phone: '11999990000',
        role: 'MANAGER',
        passwordHash,
      },
    });
    if (user.role !== 'MANAGER')
      throw new Error('O e-mail demonstrativo já pertence a cliente; não foi promovido.');
    await seedCatalog(db);
    await grantSeedUnit(db, user.id);
    await seedClients(db, user.id);

    // Dono da rede: acessa todas as unidades. Conta existente não é promovida.
    const owner = await db.user.upsert({
      where: { email: 'dono@barbearia.test' },
      update: {},
      create: {
        email: 'dono@barbearia.test',
        name: 'Dono Demonstração',
        phone: '11999990000',
        role: 'OWNER',
        passwordHash: await hashPassword('Dono-local-2026!'),
      },
    });
    if (owner.role !== 'OWNER')
      throw new Error(
        'O e-mail do dono demonstrativo já pertence a outra conta; não foi promovido.',
      );

    console.log(
      'Dono, gestor, unidade, catálogo, expedientes, clientes e histórico fictícios disponíveis. Dados existentes preservados. Credenciais locais no README.',
    );
  } finally {
    await db.$disconnect();
  }
}
seed().catch(() => {
  console.error('Falha no seed. Verifique banco e migrações.');
  process.exitCode = 1;
});
