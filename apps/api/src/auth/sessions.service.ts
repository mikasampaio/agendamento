import { randomUUID } from 'node:crypto';
import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Database } from '../database';
import { DatabaseLocks } from '../database-locks';
import { SessionChannel, User } from '../generated/prisma/client';
import { AuthSession, publicUser } from './auth.types';
import { digest, token } from './security/crypto';

const ACCESS_MS = 15 * 60 * 1000;
const SESSION_MS = 7 * 24 * 60 * 60 * 1000;

@Injectable()
export class SessionsService {
  constructor(
    private readonly db: Database,
    private readonly locks: DatabaseLocks,
  ) {}

  async create(user: User, channel: SessionChannel, upgradedHash?: string): Promise<AuthSession> {
    const id = randomUUID();
    const accessToken = token();
    const refreshToken = `${id}.${token()}`;
    const now = Date.now();

    const session = await this.db.$transaction(async (tx) => {
      // Compartilha o lock com a troca de senha: credenciais verificadas antes do reset precisam ser revalidadas.
      await this.locks.lockUser(tx, user.id);

      const current = await tx.user.findUniqueOrThrow({ where: { id: user.id } });

      if (current.passwordHash !== user.passwordHash)
        throw new UnauthorizedException('Credenciais alteradas. Entre novamente.');

      if (upgradedHash)
        await tx.user.update({ where: { id: user.id }, data: { passwordHash: upgradedHash } });

      return tx.session.create({
        data: {
          id,
          userId: user.id,
          channel,
          accessHash: digest(accessToken),
          refreshHash: digest(refreshToken),
          accessExpiresAt: new Date(now + ACCESS_MS),
          expiresAt: new Date(now + SESSION_MS),
        },
      });
    });

    return {
      accessToken,
      refreshToken,
      accessExpiresAt: session.accessExpiresAt.toISOString(),
      expiresAt: session.expiresAt.toISOString(),
      user: publicUser(user),
    };
  }

  async refresh(refreshToken: string, channel: SessionChannel): Promise<AuthSession> {
    const id = refreshToken.split('.')[0];
    const refreshHash = digest(refreshToken);
    const accessToken = token();
    const nextRefreshToken = `${id}.${token()}`;
    const now = new Date();

    const result = await this.db.$transaction(async (tx) => {
      const session = await tx.session.findUnique({ where: { id }, include: { user: true } });

      if (!session || session.channel !== channel || session.revokedAt || session.expiresAt <= now)
        return null;

      if (session.refreshHash !== refreshHash) {
        // Known previous token is a replay; arbitrary invalid tokens cannot revoke another user's session.
        if (session.previousRefreshHash === refreshHash)
          await tx.session.update({ where: { id }, data: { revokedAt: now } });

        return null;
      }

      const accessExpiresAt = new Date(
        Math.min(now.getTime() + ACCESS_MS, session.expiresAt.getTime()),
      );

      const rotated = await tx.session.updateMany({
        where: { id, refreshHash, revokedAt: null, expiresAt: { gt: now } },
        data: {
          previousRefreshHash: refreshHash,
          refreshHash: digest(nextRefreshToken),
          accessHash: digest(accessToken),
          accessExpiresAt,
        },
      });

      if (!rotated.count) return null;

      return {
        accessToken,
        refreshToken: nextRefreshToken,
        accessExpiresAt: accessExpiresAt.toISOString(),
        expiresAt: session.expiresAt.toISOString(),
        user: publicUser(session.user),
      };
    });

    if (!result) throw new UnauthorizedException('Sessão expirada ou inválida. Entre novamente.');

    return result;
  }

  async logout(refreshToken: string, channel: SessionChannel) {
    const id = refreshToken.split('.')[0];
    const refreshHash = digest(refreshToken);

    await this.db.session.updateMany({
      where: {
        id,
        channel,
        OR: [{ refreshHash }, { previousRefreshHash: refreshHash }],
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });
  }

  async authenticate(access: string | undefined, channel: SessionChannel) {
    if (!access || !/^[a-f0-9]{64}$/.test(access))
      throw new UnauthorizedException('Autenticação necessária.');

    const session = await this.db.session.findUnique({
      where: { accessHash: digest(access) },
      include: { user: true },
    });

    const now = new Date();

    if (
      !session ||
      session.channel !== channel ||
      session.revokedAt ||
      session.expiresAt <= now ||
      session.accessExpiresAt <= now
    )
      throw new UnauthorizedException('Sessão expirada ou inválida.');

    return publicUser(session.user);
  }

  async manager(access: string | undefined, channel: SessionChannel) {
    const user = await this.authenticate(access, channel);

    // OWNER também gerencia; o acesso a cada unidade é validado por UnitAccess.
    if (user.role !== 'MANAGER' && user.role !== 'OWNER')
      throw new ForbiddenException('Acesso exclusivo do gestor.');

    return user;
  }
}
