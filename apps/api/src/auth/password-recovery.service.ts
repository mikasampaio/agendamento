import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { Database } from '../database';
import { DatabaseLocks } from '../database-locks';
import { Mail } from './mail';
import { digest, token } from './security/crypto';
import { hashPassword } from './security/password';

const RESET_TOKEN_MS = 15 * 60 * 1000;

@Injectable()
export class PasswordRecoveryService {
  private readonly logger = new Logger(PasswordRecoveryService.name);

  constructor(
    private readonly db: Database,
    private readonly locks: DatabaseLocks,
    private readonly mail: Mail,
  ) {}

  async requestReset(email: string) {
    const user = await this.db.user.findUnique({ where: { email } });

    if (!user) return;

    const resetToken = token();

    const reset = await this.db.$transaction(async (tx) => {
      await this.locks.lockUser(tx, user.id);

      await tx.passwordReset.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: new Date() },
      });

      return tx.passwordReset.create({
        data: {
          userId: user.id,
          tokenHash: digest(resetToken),
          expiresAt: new Date(Date.now() + RESET_TOKEN_MS),
        },
      });
    });

    try {
      await this.mail.reset(user.email, resetToken);
    } catch {
      await this.db.passwordReset.update({ where: { id: reset.id }, data: { usedAt: new Date() } });

      this.logger.warn('Falha no envio SMTP de recuperação. Nenhuma credencial foi registrada.');
    }
  }

  async resetPassword(resetToken: string, password: string) {
    const tokenHash = digest(resetToken);

    const found = await this.db.passwordReset.findUnique({ where: { tokenHash } });

    if (!found) throw new BadRequestException('Link inválido ou expirado. Solicite outro.');

    const passwordHash = await hashPassword(password);

    await this.db.$transaction(async (tx) => {
      await this.locks.lockUser(tx, found.userId);

      const now = new Date();

      const changed = await tx.passwordReset.updateMany({
        where: { id: found.id, usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now },
      });

      if (!changed.count)
        throw new BadRequestException('Link inválido ou expirado. Solicite outro.');

      await tx.user.update({ where: { id: found.userId }, data: { passwordHash } });

      await tx.passwordReset.updateMany({
        where: { userId: found.userId, usedAt: null },
        data: { usedAt: now },
      });

      await tx.session.updateMany({
        where: { userId: found.userId, revokedAt: null },
        data: { revokedAt: now },
      });
    });
  }
}
