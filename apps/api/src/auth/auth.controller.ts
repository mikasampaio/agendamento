import {
  Body,
  CanActivate,
  Controller,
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
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiOkResponse,
  ApiSecurity,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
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
  AuthBody,
  MessageResponse,
  MobileSessionResponse,
  retryAfterHeaders,
  sessionCookieHeaders,
  UserResponse,
  WebSessionResponse,
} from './http/auth.openapi';
import { AuthValidationPipe } from './http/auth-validation.pipe';
import { AUTH_SCHEMES, credentials, refreshCookie, SessionCookies } from './http/session-cookies';
import { PasswordRecoveryService } from './password-recovery.service';
import { SessionsService } from './sessions.service';

@ApiTags('Autenticação')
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
  @ApiConflictResponse({ description: 'Não foi possível cadastrar essa conta.' })
  @ApiTooManyRequestsResponse({
    description: 'Limite de tentativas excedido.',
    headers: retryAfterHeaders,
  })
  @AuthBody(RegisterDto)
  @ApiCreatedResponse({ type: UserResponse })
  async register(@Body() body: RegisterDto) {
    return this.auth.register(body);
  }

  @Post('login')
  @SkipThrottle({ ip: false, email: false })
  @Throttle(AUTH_THROTTLES.login)
  @ApiTooManyRequestsResponse({
    description: 'Limite de tentativas excedido.',
    headers: retryAfterHeaders,
  })

  @AuthBody(LoginDto)
  @ApiCreatedResponse({ type: MobileSessionResponse })
  login(@Body() body: LoginDto) {
    return this.auth.login(body, 'MOBILE');
  }

  @Post('web/login')
  @SkipThrottle({ ip: false, email: false })
  @Throttle(AUTH_THROTTLES.login)
  @ApiTooManyRequestsResponse({
    description: 'Limite de tentativas excedido.',
    headers: retryAfterHeaders,
  })

  @AuthBody(LoginDto)
  @ApiCreatedResponse({
    type: WebSessionResponse,
    headers: sessionCookieHeaders,
    description: 'Emite bar_access e bar_refresh em Set-Cookie; não retorna tokens no JSON.',
  })
  @ApiForbiddenResponse({ description: 'Origem não permitida.' })
  @ApiHeader({
    name: 'Origin',
    required: true,
    description: 'Deve corresponder exatamente a WEB_ORIGIN.',
  })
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
  @ApiTooManyRequestsResponse({
    description: 'Limite de tentativas excedido.',
    headers: retryAfterHeaders,
  })
  @AuthBody(RefreshSessionDto)
  @ApiCreatedResponse({ type: MobileSessionResponse })
  async refresh(@Body() body: RefreshSessionDto) {
    return this.sessions.refresh(body.refreshToken, 'MOBILE');
  }

  @Post('web/refresh')
  @SkipThrottle({ ip: false, email: true })
  @Throttle(AUTH_THROTTLES.refresh)
  @ApiUnauthorizedResponse({ description: 'Refresh ausente, inválido ou expirado.' })
  @ApiTooManyRequestsResponse({
    description: 'Limite de tentativas excedido.',
    headers: retryAfterHeaders,
  })
  @ApiCookieAuth(AUTH_SCHEMES.refresh)
  @ApiCreatedResponse({
    type: WebSessionResponse,
    headers: sessionCookieHeaders,
    description: 'Rotaciona os dois cookies de sessão.',
  })
  @ApiForbiddenResponse({ description: 'Origem não permitida.' })
  @ApiHeader({
    name: 'Origin',
    required: true,
    description: 'Deve corresponder exatamente a WEB_ORIGIN.',
  })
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
  @AuthBody(RefreshSessionDto)
  @ApiCreatedResponse({ type: MessageResponse })
  async logout(@Body() body: RefreshSessionDto) {
    await this.sessions.logout(body.refreshToken, 'MOBILE');
    return { message: 'Sessão encerrada.' };
  }

  @Post('web/logout')
  @ApiSecurity({})
  @ApiCookieAuth(AUTH_SCHEMES.refresh)
  @ApiCreatedResponse({
    type: MessageResponse,
    description: 'Revoga a sessão e expira ambos os cookies. Idempotente mesmo sem cookie.',
    headers: sessionCookieHeaders,
  })
  @ApiForbiddenResponse({ description: 'Origem não permitida.' })
  @ApiHeader({
    name: 'Origin',
    required: true,
    description: 'Deve corresponder exatamente a WEB_ORIGIN.',
  })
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
  @ApiTooManyRequestsResponse({
    description: 'Limite de tentativas excedido.',
    headers: retryAfterHeaders,
  })
  @AuthBody(ForgotPasswordDto)
  @ApiCreatedResponse({ type: MessageResponse })
  async forgot(@Body() body: ForgotPasswordDto) {
    await this.recovery.requestReset(body.email);
    return { message: 'Se houver uma conta com esse e-mail, enviaremos as instruções.' };
  }

  @Post('reset-password')
  @SkipThrottle({ ip: false, email: true })
  @Throttle(AUTH_THROTTLES.reset)
  @ApiTooManyRequestsResponse({
    description: 'Limite de tentativas excedido.',
    headers: retryAfterHeaders,
  })
  @AuthBody(ResetPasswordDto)
  @ApiCreatedResponse({ type: MessageResponse })
  async reset(@Body() body: ResetPasswordDto) {
    await this.recovery.resetPassword(body.token, body.password);
    return { message: 'Senha alterada. Entre novamente em seus dispositivos.' };
  }

  @Get('me')
  @ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' })
  @ApiCookieAuth(AUTH_SCHEMES.access)
  @ApiBearerAuth(AUTH_SCHEMES.mobile)
  @ApiOkResponse({ type: UserResponse })
  @Header('Cache-Control', 'no-store')
  me(@Req() req: Request) {
    const c = credentials(req);
    return this.sessions.authenticate(c.access, c.channel);
  }

  @Patch('me')
  @AuthBody(UpdateProfileDto)
  @ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' })
  @ApiCookieAuth(AUTH_SCHEMES.access)
  @ApiBearerAuth(AUTH_SCHEMES.mobile)
  @ApiOkResponse({ type: UserResponse })
  @ApiForbiddenResponse({ description: 'Origem não permitida.' })
  @ApiHeader({
    name: 'Origin',
    required: false,
    description: 'Obrigatório para autenticação por cookie; não exigido para Bearer mobile.',
  })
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
    await this.sessions.manager(c.access, c.channel);

    if (c.channel === 'WEB' && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      const { webOrigin } = this.config.getOrThrow('app', { infer: true });

      if (req.headers.origin !== webOrigin) throw new ForbiddenException('Origem não permitida.');
    }

    return true;
  }
}

@ApiTags('Gestão')
@ApiForbiddenResponse({ description: 'Acesso exclusivo do gestor.' })
@Controller('management')
@UseGuards(ManagerGuard)
export class ManagementController {
  constructor(private readonly sessions: SessionsService) {}

  @Get('me')
  @ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' })
  @ApiCookieAuth(AUTH_SCHEMES.access)
  @ApiBearerAuth(AUTH_SCHEMES.mobile)
  @ApiOkResponse({ type: UserResponse })
  @Header('Cache-Control', 'no-store')
  me(@Req() req: Request) {
    const c = credentials(req);
    return this.sessions.manager(c.access, c.channel);
  }
}
