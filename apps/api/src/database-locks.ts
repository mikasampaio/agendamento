import { Injectable } from '@nestjs/common';
import type { Prisma } from './generated/prisma/client';

/**
 * Locks de linhas existentes, usados somente dentro de db.$transaction.
 *
 * FOR UPDATE faz outra transação que tenta bloquear/alterar a mesma linha
 * aguardar. O PostgreSQL libera o lock no commit ou rollback da transação.
 * Não substitui autenticação, validação de disponibilidade ou constraints.
 *
 * Os serviços mantêm a ordem dos locks: autor, cliente (quando houver),
 * profissional. Este provider não abre transações nem decide regras HTTP.
 */
@Injectable()
export class DatabaseLocks {
  async lockUser(tx: Prisma.TransactionClient, userId: string): Promise<boolean> {
    const users = await tx.$queryRaw<
      { id: string }[]
    >`SELECT id FROM "User" WHERE id = ${userId}::uuid FOR UPDATE`;

    return users.length > 0;
  }

  async lockClient(tx: Prisma.TransactionClient, clientId: string): Promise<boolean> {
    const clients = await tx.$queryRaw<
      { id: string }[]
    >`SELECT id FROM "User" WHERE id = ${clientId}::uuid AND role = 'CLIENT' FOR UPDATE`;

    return clients.length > 0;
  }

  async lockService(tx: Prisma.TransactionClient, serviceId: string): Promise<boolean> {
    const services = await tx.$queryRaw<
      { id: string }[]
    >`SELECT id FROM "Service" WHERE id = ${serviceId}::uuid FOR UPDATE`;

    return services.length > 0;
  }

  async lockProfessional(tx: Prisma.TransactionClient, professionalId: string): Promise<boolean> {
    const professionals = await tx.$queryRaw<
      { id: string }[]
    >`SELECT id FROM "Professional" WHERE id = ${professionalId}::uuid FOR UPDATE`;

    return professionals.length > 0;
  }

  /**
   * Unidade e todos os seus profissionais (ordem por ID), para mudanças que afetam a unidade
   * inteira, como o fuso. Confirmações bloqueiam o profissional antes de ler o fuso.
   */
  async lockUnitProfessionals(tx: Prisma.TransactionClient, unitId: number): Promise<boolean> {
    const units = await tx.$queryRaw<
      { id: number }[]
    >`SELECT id FROM "Establishment" WHERE id = ${unitId} FOR UPDATE`;

    if (!units.length) return false;

    await tx.$queryRaw`SELECT id FROM "Professional" WHERE "unitId" = ${unitId} ORDER BY id FOR UPDATE`;

    return true;
  }
}
