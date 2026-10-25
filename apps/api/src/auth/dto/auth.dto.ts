import { z } from 'zod';
import { schemas } from './auth.schemas';

// Schemas remain the runtime authority; these classes provide Nest metadata and named contracts.
export class RegisterDto implements z.infer<typeof schemas.register> {
  static readonly schema = schemas.register;
  email!: string;
  password!: string;
  name!: string;
  phone!: string;
}
export class LoginDto implements z.infer<typeof schemas.login> {
  static readonly schema = schemas.login;
  email!: string;
  password!: string;
}
export class ForgotPasswordDto implements z.infer<typeof schemas.forgot> {
  static readonly schema = schemas.forgot;
  email!: string;
}
export class ResetPasswordDto implements z.infer<typeof schemas.reset> {
  static readonly schema = schemas.reset;
  token!: string;
  password!: string;
}
export class RefreshSessionDto implements z.infer<typeof schemas.refresh> {
  static readonly schema = schemas.refresh;
  refreshToken!: string;
}
export class UpdateProfileDto implements z.infer<typeof schemas.profile> {
  static readonly schema = schemas.profile;
  name!: string;
  phone!: string;
}
