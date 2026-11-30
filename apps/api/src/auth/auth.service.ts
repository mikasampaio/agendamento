import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Database } from '../database';
import { Prisma, SessionChannel } from '../generated/prisma/client';
import { publicUser } from './auth.types';
import { LoginDto, RegisterDto, UpdateProfileDto } from './dto/auth.dto';
import { token } from './security/crypto';
import { hashPassword, needsPasswordRehash, verifyPassword } from './security/password';
import { SessionsService } from './sessions.service';

@Injectable()
export class AuthService {
  private dummyHash?: Promise<string>;

  constructor(
    private readonly db: Database,
    private readonly sessions: SessionsService,
  ) {}

  async register(data: RegisterDto) {
    const passwordHash = await hashPassword(data.password);

    try {
      return publicUser(
        await this.db.user.create({
          data: {
            email: data.email,
            name: data.name,
            phone: data.phone,
            passwordHash,
            role: 'CLIENT',
          },
        }),
      );
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
        throw new ConflictException(
          'Não foi possível cadastrar essa conta. Tente entrar ou recuperar a senha.',
        );

      throw error;
    }
  }

  async login({ email, password }: LoginDto, channel: SessionChannel) {
    const user = await this.db.user.findUnique({ where: { email } });

    this.dummyHash ??= hashPassword(token());

    const valid = await verifyPassword(password, user?.passwordHash ?? (await this.dummyHash));

    // Painel (WEB) é de gestores e do dono; o app (MOBILE), só de clientes. Inativo não entra.
    const allowed =
      !!user?.active && (channel === 'WEB' ? user.role !== 'CLIENT' : user.role === 'CLIENT');

    if (!valid || !user || !allowed)
      throw new UnauthorizedException('E-mail ou senha inválidos para este ambiente.');

    const upgradedHash = needsPasswordRehash(user.passwordHash)
      ? await hashPassword(password)
      : undefined;

    return this.sessions.create(user, channel, upgradedHash);
  }

  async profile(id: string, data: UpdateProfileDto) {
    return publicUser(
      await this.db.user.update({ where: { id }, data: { name: data.name, phone: data.phone } }),
    );
  }
}
