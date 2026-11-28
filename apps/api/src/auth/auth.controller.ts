import {
  Body,
  CanActivate,
  Controller,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Get,
  Header,
  Injectable,
  Patch,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
  UsePipes,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SkipThrottle, Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import type { Configuration } from '../config/configuration';
import { AUTH_THROTTLES } from '../rate-limit/throttler.config';
import { AuthService } from './auth.service';
import {
  ForgotPasswordDto,
  LoginDto,
  RefreshSessionDto,
  RegisterDto,
  ResetPasswordDto,
  UpdateProfileDto,
} from './dto/auth.dto';
import {
  AuthApi,
  CurrentUserApi,
  ForgotPasswordApi,
  ManagementApi,
  ManagementCurrentUserApi,
  MobileLoginApi,
  MobileLogoutApi,
  MobileRefreshApi,
  RegisterApi,
  ResetPasswordApi,
  UpdateProfileApi,
  WebLoginApi,
  WebLogoutApi,
  WebRefreshApi,
} from './http/auth.openapi';
import { AuthValidationPipe } from './http/auth-validation.pipe';
import { credentials, refreshCookie, SessionCookies } from './http/session-cookies';
import { PasswordRecoveryService } from './password-recovery.service';
import { SessionsService } from './sessions.service';

@AuthApi()
@Controller('auth')
@UseGuards(ThrottlerGuard)
@UsePipes(AuthValidationPipe)
@SkipThrottle({ ip: true, email: true })
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionsService,
    private readonly recovery: PasswordRecoveryService,
    private readonly config: ConfigService<Configuration, true>,
    private readonly sessionCookies: SessionCookies,
  ) {}

  private origin(req: Request) {
    if (req.headers.origin !== this.config.getOrThrow('app', { infer: true }).webOrigin)
      throw new ForbiddenException('Origem não permitida.');
  }

  @Post('register')
  @SkipThrottle({ ip: false, email: true })
  @Throttle(AUTH_THROTTLES.register)
  @RegisterApi()
  async register(@Body() body: RegisterDto) {
    return this.auth.register(body);
  }

  @Post('login')
  @SkipThrottle({ ip: false, email: false })
  @Throttle(AUTH_THROTTLES.login)
  @MobileLoginApi()
  login(@Body() body: LoginDto) {
    return this.auth.login(body, 'MOBILE');
  }

  @Post('web/login')
  @SkipThrottle({ ip: false, email: false })
  @Throttle(AUTH_THROTTLES.login)
  @WebLoginApi()
  async webLogin(
    @Req() req: Request,
    @Body() body: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.origin(req);
    const session = await this.auth.login(body, 'WEB');
    this.sessionCookies.set(res, session);
    return { user: session.user, accessExpiresAt: session.accessExpiresAt };
  }

  @Post('refresh')
  @SkipThrottle({ ip: false, email: true })
  @Throttle(AUTH_THROTTLES.refresh)
  @MobileRefreshApi()
  async refresh(@Body() body: RefreshSessionDto) {
    return this.sessions.refresh(body.refreshToken, 'MOBILE');
  }

  @Post('web/refresh')
  @SkipThrottle({ ip: false, email: true })
  @Throttle(AUTH_THROTTLES.refresh)
  @WebRefreshApi()
  async webRefresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    this.origin(req);
    const refreshToken = refreshCookie(req);
    if (!refreshToken) {
      this.sessionCookies.clear(res);
      throw new UnauthorizedException('Sessão expirada. Entre novamente.');
    }
    try {
      const result = await this.sessions.refresh(refreshToken, 'WEB');
      this.sessionCookies.set(res, result);
      return { user: result.user, accessExpiresAt: result.accessExpiresAt };
    } catch (error) {
      this.sessionCookies.clear(res);
      throw error;
    }
  }

  @Post('logout')
  @MobileLogoutApi()
  async logout(@Body() body: RefreshSessionDto) {
    await this.sessions.logout(body.refreshToken, 'MOBILE');
    return { message: 'Sessão encerrada.' };
  }

  @Post('web/logout')
  @WebLogoutApi()
  async webLogout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    this.origin(req);
    const value = refreshCookie(req);
    if (value) await this.sessions.logout(value, 'WEB');
    this.sessionCookies.clear(res);
    return { message: 'Sessão encerrada.' };
  }

  @Post('forgot-password')
  @SkipThrottle({ ip: false, email: false })
  @Throttle(AUTH_THROTTLES.forgot)
  @ForgotPasswordApi()
  async forgot(@Body() body: ForgotPasswordDto) {
    await this.recovery.requestReset(body.email);
    return { message: 'Se houver uma conta com esse e-mail, enviaremos as instruções.' };
  }

  @Post('reset-password')
  @SkipThrottle({ ip: false, email: true })
  @Throttle(AUTH_THROTTLES.reset)
  @ResetPasswordApi()
  async reset(@Body() body: ResetPasswordDto) {
    await this.recovery.resetPassword(body.token, body.password);
    return { message: 'Senha alterada. Entre novamente em seus dispositivos.' };
  }

  @Get('me')
  @CurrentUserApi()
  @Header('Cache-Control', 'no-store')
  me(@Req() req: Request) {
    const c = credentials(req);
    return this.sessions.authenticate(c.access, c.channel);
  }

  @Patch('me')
  @UpdateProfileApi()
  async profile(@Req() req: Request, @Body() body: UpdateProfileDto) {
    const c = credentials(req);
    if (c.channel === 'WEB') this.origin(req);
    const user = await this.sessions.authenticate(c.access, c.channel);
    return this.auth.profile(user.id, body);
  }
}

@Injectable()
export class ManagerGuard implements CanActivate {
  constructor(
    private readonly sessions: SessionsService,
    private readonly config: ConfigService<Configuration, true>,
  ) {}

  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<Request>();
    const c = credentials(req);
    const manager = await this.sessions.manager(c.access, c.channel);
    (req as Request & { authenticatedManagerId: string }).authenticatedManagerId = manager.id;

    if (c.channel === 'WEB' && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      const { webOrigin } = this.config.getOrThrow('app', { infer: true });

      if (req.headers.origin !== webOrigin) throw new ForbiddenException('Origem não permitida.');
    }

    return true;
  }
}

/** ID do gestor autenticado pelo ManagerGuard (usado para validar o acesso à unidade). */
export const CurrentManagerId = createParamDecorator(
  (_data: unknown, context: ExecutionContext) => {
    const request = context
      .switchToHttp()
      .getRequest<Request & { authenticatedManagerId?: string }>();

    if (!request.authenticatedManagerId) throw new Error('ManagerGuard não foi executado.');

    return request.authenticatedManagerId;
  },
);

@ManagementApi()
@Controller('management')
@UseGuards(ManagerGuard)
export class ManagementController {
  constructor(private readonly sessions: SessionsService) {}

  @Get('me')
  @ManagementCurrentUserApi()
  @Header('Cache-Control', 'no-store')
  me(@Req() req: Request) {
    const c = credentials(req);
    return this.sessions.manager(c.access, c.channel);
  }
}
