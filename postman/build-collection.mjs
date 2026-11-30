// Gera postman/Barbearia-openapi.postman_collection.json a partir de docs/openapi.json.
// Agrupa por público (Público / Cliente / Gestor) → tag, com nomes em PT, descrições,
// auth (Bearer no app, cookie + Origin na gestão), Idempotency-Key e corpo de exemplo.
// Uso: node postman/build-collection.mjs  (rode depois de `pnpm docs:openapi`).
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const spec = JSON.parse(readFileSync(resolve(root, 'docs/openapi.json'), 'utf8'));

// Nome legível por rota (METHOD path). Faltando, cai no fallback humanizado.
const NAMES = {
  'GET /health': 'Status da API',
  'GET /demo/status': 'Status do modo demonstração',
  'POST /auth/register': 'Cadastrar cliente',
  'POST /auth/login': 'Login do cliente (app)',
  'POST /auth/refresh': 'Renovar sessão (app)',
  'POST /auth/logout': 'Logout (app)',
  'POST /auth/forgot-password': 'Solicitar recuperação de senha',
  'POST /auth/reset-password': 'Redefinir senha com token',
  'GET /catalog/units': 'Listar unidades',
  'GET /catalog/establishment': 'Dados da unidade',
  'GET /catalog/services': 'Listar serviços',
  'GET /catalog/services/{id}': 'Detalhar serviço',
  'GET /catalog/services/{id}/professionals': 'Profissionais do serviço',
  'GET /catalog/services/{id}/professionals/{professionalId}': 'Habilitação serviço × profissional',
  'GET /catalog/professionals': 'Listar profissionais',
  'GET /catalog/professionals/{id}': 'Detalhar profissional',
  'GET /availability/policy': 'Política de agendamento',
  'GET /availability/slots': 'Horários livres',
  'GET /auth/me': 'Meu perfil',
  'PATCH /auth/me': 'Atualizar meu perfil',
  'POST /appointments': 'Criar agendamento',
  'GET /appointments': 'Listar meus agendamentos',
  'GET /appointments/{id}': 'Detalhar meu agendamento',
  'GET /appointments/attempts/{idempotencyKey}': 'Recuperar tentativa por Idempotency-Key',
  'POST /appointments/{id}/cancel': 'Cancelar meu agendamento',
  'POST /appointments/{id}/reschedule': 'Reagendar meu agendamento',
  'GET /appointments/{id}/slots': 'Horários para reagendar',
  'POST /auth/web/login': 'Login do gestor (painel)',
  'POST /auth/web/refresh': 'Renovar sessão (painel)',
  'POST /auth/web/logout': 'Logout (painel)',
  'GET /management/me': 'Gestor autenticado',
  'GET /management/catalog/establishment': 'Unidade (gestão)',
  'PATCH /management/catalog/establishment': 'Atualizar unidade',
  'PATCH /management/catalog/establishment/timezone': 'Atualizar fuso da unidade',
  'GET /management/catalog/services': 'Listar serviços (gestão)',
  'POST /management/catalog/services': 'Criar serviço',
  'PATCH /management/catalog/services/{id}': 'Atualizar serviço',
  'POST /management/catalog/services/{id}/promotions': 'Criar promoção do serviço',
  'DELETE /management/catalog/services/{id}/promotions/{promotionId}':
    'Remover promoção do serviço',
  'GET /management/catalog/professionals': 'Listar profissionais (gestão)',
  'POST /management/catalog/professionals': 'Criar profissional',
  'PATCH /management/catalog/professionals/{id}': 'Atualizar profissional',
  'PATCH /management/catalog/professionals/{id}/unit': 'Mover profissional de unidade',
  'GET /management/availability/slots': 'Horários livres (gestão)',
  'GET /management/availability/professionals/{professionalId}': 'Expediente do profissional',
  'PUT /management/availability/professionals/{professionalId}':
    'Definir expediente do profissional',
  'GET /management/units': 'Listar unidades (rede)',
  'POST /management/units': 'Criar unidade',
  'PATCH /management/units/{id}/active': 'Ativar/desativar unidade',
  'GET /management/units/{id}/managers': 'Gestores da unidade',
  'PUT /management/units/{id}/managers/{userId}': 'Atribuir gestor à unidade',
  'DELETE /management/units/{id}/managers/{userId}': 'Remover gestor da unidade',
  'GET /management/managers': 'Listar gestores',
  'GET /management/appointments': 'Agenda (lista)',
  'POST /management/appointments': 'Criar agendamento manual',
  'GET /management/appointments/clients': 'Buscar clientes',
  'GET /management/appointments/attention': 'Pontos de atenção',
  'POST /management/appointments/{id}/duration': 'Ajustar duração',
  'POST /management/appointments/{id}/finish': 'Encerrar (concluído/não compareceu)',
  'POST /management/appointments/{id}/cancel': 'Cancelar (gestão)',
  'POST /management/appointments/{id}/reschedule': 'Reagendar (gestão)',
  'GET /management/appointments/{id}/slots': 'Horários para reagendar (gestão)',
  'GET /management/appointments/{id}': 'Detalhar agendamento (gestão)',
};

// Ordem das pastas por público e por tag.
const AUDIENCES = ['Público', 'Cliente', 'Gestor'];
const TAG_ORDER = [
  'Health',
  'Demo',
  'Autenticação',
  'Catálogo público',
  'Disponibilidade pública',
  'Conta',
  'Agendamentos do cliente',
  'Sessão do gestor',
  'Gestão do catálogo',
  'Gestão da disponibilidade',
  'Unidades da rede',
  'Agenda do gestor',
];

const audienceOf = (path, tag) => {
  if (path.startsWith('/management') || path.startsWith('/auth/web')) return 'Gestor';
  if (tag === 'Agendamentos do cliente' || path === '/auth/me') return 'Cliente';
  return 'Público';
};

// Tag normalizada (um domínio por rota).
const tagOf = (path, tags) => {
  if (path.startsWith('/auth/web') || path === '/management/me') return 'Sessão do gestor';
  if (path === '/auth/me') return 'Conta';
  const t = (tags || [])[0] || 'Outros';
  return t === 'Demonstração' ? 'Demo' : t;
};

// --- Exemplo de corpo a partir do schema ---
const refSchema = (ref) => spec.components.schemas[ref.split('/').pop()];
const example = (schema, depth = 0) => {
  if (!schema || depth > 6) return null;
  if (schema.$ref) return example(refSchema(schema.$ref), depth);
  if (schema.allOf) return Object.assign({}, ...schema.allOf.map((s) => example(s, depth) ?? {}));
  if ('example' in schema) return schema.example;
  if ('default' in schema) return schema.default;
  if (schema.enum) return schema.enum[0];
  if (schema.type === 'array') return [example(schema.items, depth + 1)].filter((v) => v !== null);
  if (schema.type === 'object' || schema.properties) {
    const out = {};
    for (const [key, prop] of Object.entries(schema.properties || {}))
      out[key] = example(prop, depth + 1);
    return out;
  }
  if (schema.type === 'integer' || schema.type === 'number') return 0;
  if (schema.type === 'boolean') return false;
  if (schema.format === 'date-time') return new Date().toISOString();
  if (schema.format === 'email') return 'cliente@exemplo.test';
  return '';
};

const humanize = (method, path) => `${method} ${path.replace(/\{(\w+)\}/g, ':$1')}`;

// --- Monta cada request ---
const buildRequest = (method, path, op, audience) => {
  const key = `${method} ${path}`;
  const sec = (op.security || []).map((s) => Object.keys(s)[0]).filter(Boolean);
  const params = op.parameters || [];
  const headerParams = params.filter((p) => p.in === 'header');
  const pathParams = params.filter((p) => p.in === 'path');
  const queryParams = params.filter((p) => p.in === 'query');
  const bearer = sec.includes('mobileBearer') && audience === 'Cliente';
  const isWrite = method !== 'GET';
  const needsOrigin = path.startsWith('/auth/web') || (path.startsWith('/management') && isWrite);

  const header = [];
  if (op.requestBody) header.push({ key: 'Content-Type', value: 'application/json' });
  if (headerParams.some((p) => p.name === 'Idempotency-Key'))
    header.push({
      key: 'Idempotency-Key',
      value: '{{$guid}}',
      description:
        'Chave de idempotência, única por operação (reenvio com a mesma chave devolve o mesmo resultado).',
    });
  if (needsOrigin) header.push({ key: 'Origin', value: '{{web_origin}}' });

  const segments = path
    .replace(/^\//, '')
    .split('/')
    .map((s) => s.replace(/\{(\w+)\}/g, ':$1'));
  const url = {
    raw: `{{base_url}}/${segments.join('/')}`,
    host: ['{{base_url}}'],
    path: segments,
  };
  if (pathParams.length)
    url.variable = pathParams.map((p) => ({ key: p.name, value: '', description: p.description }));
  if (queryParams.length)
    url.query = queryParams.map((p) => ({
      key: p.name,
      value: p.schema?.example != null ? String(p.schema.example) : '',
      description: `${p.required ? 'obrigatório' : 'opcional'}${p.description ? ` · ${p.description}` : ''}`,
      disabled: !p.required,
    }));

  const descLines = [];
  if (bearer) descLines.push('🔑 Requer Bearer do cliente (`{{access_token}}`).');
  else if (audience === 'Gestor')
    descLines.push(
      '🔑 Sessão do gestor por cookie — rode **Login do gestor (painel)** antes e mantenha o Cookie Jar ligado.',
    );
  else descLines.push('🌐 Rota pública.');
  if (needsOrigin)
    descLines.push('Envia `Origin: {{web_origin}}` (exigido em escritas por cookie).');
  if (header.some((h) => h.key === 'Idempotency-Key'))
    descLines.push('Header `Idempotency-Key` obrigatório.');
  if (op.description) descLines.push('', op.description);

  const req = {
    name: NAMES[key] || humanize(method, path),
    request: {
      method,
      header,
      url,
      description: descLines.join('\n'),
    },
    response: [],
  };
  if (bearer)
    req.request.auth = {
      type: 'bearer',
      bearer: [{ key: 'token', value: '{{access_token}}', type: 'string' }],
    };
  if (op.requestBody) {
    const schema = op.requestBody.content?.['application/json']?.schema;
    req.request.body = {
      mode: 'raw',
      raw: JSON.stringify(example(schema), null, 2),
      options: { raw: { language: 'json' } },
    };
  }
  return req;
};

// --- Agrupa em pastas público → tag ---
const tree = {};
for (const [path, ops] of Object.entries(spec.paths)) {
  for (const [m, op] of Object.entries(ops)) {
    if (!['get', 'post', 'patch', 'put', 'delete'].includes(m)) continue;
    const method = m.toUpperCase();
    const tag = tagOf(path, op.tags);
    const audience = audienceOf(path, op.tags?.[0]);
    tree[audience] ??= {};
    tree[audience][tag] ??= [];
    tree[audience][tag].push(buildRequest(method, path, op, audience));
  }
}

const folderAuth = {
  Público: { type: 'noauth' },
  Cliente: {
    type: 'bearer',
    bearer: [{ key: 'token', value: '{{access_token}}', type: 'string' }],
  },
  Gestor: { type: 'noauth' },
};
const audienceDesc = {
  Público:
    'Rotas abertas: diagnóstico, cadastro/login, catálogo e disponibilidade. Não exigem autenticação.',
  Cliente:
    'App do cliente. Autentica com **Login do cliente (app)** e usa o Bearer `{{access_token}}` (herdado da pasta).',
  Gestor:
    'Painel do gestor. Autentica com **Login do gestor (painel)** (cookies). Mantenha o Cookie Jar ligado; escritas enviam `Origin`.',
};

const item = AUDIENCES.filter((a) => tree[a]).map((audience) => ({
  name: audience,
  description: audienceDesc[audience],
  auth: folderAuth[audience],
  item: Object.keys(tree[audience])
    .sort((a, b) => TAG_ORDER.indexOf(a) - TAG_ORDER.indexOf(b))
    .map((tag) => ({ name: tag, item: tree[audience][tag] })),
}));

const collection = {
  info: {
    name: 'Barbearia — API (OpenAPI)',
    description:
      'Gerada de `docs/openapi.json` por `postman/build-collection.mjs`. Agrupada por público: **Público**, **Cliente** e **Gestor**.\n\n' +
      '- **base_url**: `http://localhost:3001` (ambiente *Barbearia — Local*).\n' +
      '- **Cliente**: após *Login do cliente (app)*, copie o `accessToken` da resposta para a variável `access_token`.\n' +
      '- **Gestor**: *Login do gestor (painel)* grava cookies; mantenha o Cookie Jar ligado. Escritas enviam `Origin: {{web_origin}}`.\n' +
      '- **Idempotency-Key**: usa `{{$guid}}` (único a cada envio).\n\n' +
      'Corpos são exemplos derivados do schema — ajuste os valores antes de enviar.',
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
  },
  item,
  variable: [
    { key: 'base_url', value: 'http://localhost:3001', type: 'string' },
    { key: 'web_origin', value: 'http://localhost:3000', type: 'string' },
    { key: 'access_token', value: '', type: 'string' },
  ],
};

const count = item.reduce((n, a) => n + a.item.reduce((k, t) => k + t.item.length, 0), 0);
writeFileSync(
  resolve(root, 'postman/Barbearia-openapi.postman_collection.json'),
  `${JSON.stringify(collection, null, 2)}\n`,
);
console.log(`ok: ${count} requisições em ${item.length} públicos`);
for (const a of item)
  console.log(`  ${a.name}: ${a.item.map((t) => `${t.name}(${t.item.length})`).join(', ')}`);
