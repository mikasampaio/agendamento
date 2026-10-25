import assert from 'node:assert/strict';
import { test } from 'node:test';
import { schemas } from './auth/dto/auth.schemas';
import { parse } from './auth/http/auth-validation.pipe';
import { digest, token } from './auth/security/crypto';
import { hashPassword, needsPasswordRehash, verifyPassword } from './auth/security/password';

test('senhas usam Argon2id com salt independente e rejeitam hashes inválidos', async () => {
  const password = 'Senha de teste longa!';
  const a = await hashPassword(password);
  const b = await hashPassword(password);
  assert.ok(a.startsWith('$argon2id$'));
  assert.equal(needsPasswordRehash(a), false);
  assert.notEqual(a, b);
  assert.ok(!a.includes(password));
  assert.equal(await verifyPassword(password, a), true);
  assert.equal(await verifyPassword('outra senha', a), false);
  assert.equal(await verifyPassword(password, 'inválido'), false);
  assert.equal(await verifyPassword(password, '$argon2id$inválido'), false);
});
test('cadastro e perfil rejeitam campos de privilégio ou propriedade', () => {
  const valid = {
    name: 'Teste',
    email: ' TESTE@example.test ',
    phone: '11999990000',
    password: 'Senha de teste longa!',
  };
  assert.equal(parse(schemas.register, valid).email, 'teste@example.test');
  for (const field of ['role', 'id', 'passwordHash'])
    assert.throws(() => parse(schemas.register, { ...valid, [field]: 'MANAGER' }));
  assert.throws(() =>
    parse(schemas.profile, { name: 'Teste', phone: '11999990000', role: 'MANAGER' }),
  );
  assert.throws(() =>
    parse(schemas.refresh, { refreshToken: `${'-'.repeat(36)}.${'f'.repeat(64)}` }),
  );
});
test('tokens são aleatórios e sua impressão digital não contém o segredo', () => {
  const a = token();
  assert.equal(a.length, 64);
  assert.notEqual(a, token());
  assert.notEqual(digest(a), a);
});

test('compatibilidade legada valida formato e exige migração', async () => {
  const legacy =
    'scrypt-v1$0123456789abcdef0123456789abcdef$adf307805f728ce5bdc5caf5fe50417d6a4a8cb11c351dca99c9d543ce9bd84a8faf57af492cd32134ac56808d18253fbf420ab9907e1146430d9ed45c29981f';
  assert.equal(needsPasswordRehash(legacy), true);
  assert.equal(await verifyPassword('Senha-teste-segura-2026!', legacy), true);
  assert.equal(await verifyPassword('incorreta', legacy), false);
  assert.equal(await verifyPassword('Senha-teste-segura-2026!', `${legacy}$extra`), false);
});
