import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateConfiguration } from './config/configuration';

const DATABASE_URL = 'postgresql://local:local@localhost:5432/local';
const production = {
  DATABASE_URL,
  NODE_ENV: 'production',
  WEB_ORIGIN: 'https://barbearia.example',
  PASSWORD_RESET_URL: 'https://barbearia.example/reset-password',
  SMTP_HOST: 'smtp.example',
  MAIL_FROM: 'Barbearia <noreply@barbearia.example>',
};
test('falha na inicialização quando variáveis obrigatórias estão ausentes', () => {
  assert.throws(() => validateConfiguration({}), /DATABASE_URL/);
});
test('rejeita portas, URLs, origem e booleanos inválidos', () => {
  for (const [key, value] of Object.entries({
    PORT: '0',
    SMTP_PORT: '65536',
    DATABASE_URL: 'https://localhost',
    WEB_ORIGIN: 'http://localhost:3000/path',
    PASSWORD_RESET_URL: 'ftp://example.test/reset',
    SMTP_SECURE: 'yes',
  })) {
    assert.throws(() => validateConfiguration({ DATABASE_URL, [key]: value }), new RegExp(key));
  }
});
test('aplica padrões locais e converte números/booleanos antes de fornecer a configuração', () => {
  const config = validateConfiguration({ DATABASE_URL });
  assert.equal(config.app.port, 3001);
  assert.equal(config.app.production, false);
  assert.equal(config.database.url, DATABASE_URL);
  assert.equal(config.mail.port, 1025);
  assert.equal(config.mail.secure, false);
  assert.equal(config.mail.user, undefined);
  const custom = validateConfiguration({
    DATABASE_URL,
    PORT: '3031',
    SMTP_SECURE: 'true',
    SMTP_USER: '',
    SMTP_PASSWORD: '',
  });
  assert.equal(custom.app.port, 3031);
  assert.equal(custom.mail.secure, true);
  assert.equal(custom.mail.password, undefined);
});
test('produção exige SMTP explícito e URLs HTTPS, mantendo STARTTLS quando secure=false', () => {
  assert.throws(
    () => validateConfiguration({ DATABASE_URL, NODE_ENV: 'production' }),
    /SMTP_HOST.*MAIL_FROM.*PASSWORD_RESET_URL|PASSWORD_RESET_URL.*SMTP_HOST/,
  );
  assert.throws(
    () => validateConfiguration({ ...production, WEB_ORIGIN: 'http://barbearia.example' }),
    /WEB_ORIGIN/,
  );
  assert.throws(
    () =>
      validateConfiguration({
        ...production,
        PASSWORD_RESET_URL: 'http://barbearia.example/reset',
      }),
    /PASSWORD_RESET_URL/,
  );
  assert.equal(validateConfiguration(production).mail.requireTls, true);
  assert.equal(
    validateConfiguration({ ...production, SMTP_SECURE: 'true' }).mail.requireTls,
    false,
  );
});
test('credenciais SMTP devem ser configuradas em conjunto', () => {
  assert.throws(() => validateConfiguration({ DATABASE_URL, SMTP_USER: 'local' }), /SMTP_PASSWORD/);
  assert.throws(
    () => validateConfiguration({ DATABASE_URL, SMTP_PASSWORD: 'local-secret' }),
    /SMTP_USER/,
  );
});
test('erros de configuração não expõem valores sensíveis', () => {
  assert.throws(
    () =>
      validateConfiguration({
        DATABASE_URL: 'https://user:secret@example.test/db',
        SMTP_PASSWORD: 'smtp-secret',
      }),
    (error) => {
      assert.ok(error instanceof Error);
      assert.ok(error.message.includes('DATABASE_URL'));
      assert.ok(!error.message.includes('secret'));
      assert.ok(!error.message.includes('example.test'));
      return true;
    },
  );
});

test('demo exige booleano explícito e banco dedicado, sem expor a conexão', () => {
  assert.equal(validateConfiguration({ DATABASE_URL }).app.demoMode, false);
  assert.throws(() => validateConfiguration({ DATABASE_URL, DEMO_MODE: 'yes' }), /DEMO_MODE/);
  assert.throws(() => validateConfiguration({ DATABASE_URL, DEMO_MODE: 'true' }), /DATABASE_URL/);
  for (const name of ['agendamento_demo', 'agendamento_demo_20261101']) {
    assert.equal(
      validateConfiguration({
        DATABASE_URL: `postgresql://local:local@localhost/${name}`,
        DEMO_MODE: 'true',
      }).app.demoMode,
      true,
    );
  }
});
