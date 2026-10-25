import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { hashPassword } from '../src/auth/security/password';
import { validateConfiguration } from '../src/config/configuration';
import { PrismaClient } from '../src/generated/prisma/client';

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
    console.log(
      'Gestor fictício disponível. Credenciais locais no README. Contas existentes não foram alteradas.',
    );
  } finally {
    await db.$disconnect();
  }
}
seed().catch(() => {
  console.error('Falha no seed. Verifique banco e migrações.');
  process.exitCode = 1;
});
