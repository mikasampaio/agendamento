# Barbearia Aurora

**Agendamento para barbearias: app do cliente, painel de gestão e API com as regras centralizadas.**

Projeto autoral de portfólio para uma rede fictícia de barbearias da mesma marca, com várias unidades. O cliente consulta serviços e profissionais, escolhe um horário e gerencia suas reservas pelo app; o gestor mantém catálogo, equipe, expediente, clientes e agenda por um painel web.

Monorepo TypeScript com **React Native/Expo**, **Next.js**, **NestJS** e **PostgreSQL/Prisma**. O foco técnico é a integração entre interfaces e API, o ciclo seguro de sessão e a consistência dos agendamentos sob requisições simultâneas e falhas de conexão.

> **Estado:** demonstração local, sem operação comercial nem usuários reais. Não há deploy público nem APK/AAB; a validação visual em aparelho Android segue pendente.

[Funcionalidades](#funcionalidades) · [Arquitetura](#arquitetura) · [Decisões técnicas](#decisões-técnicas) · [Como rodar](#como-rodar) · [Testes](#testes-e-qualidade) · [Futuro](#implementações-futuras) · [Docs](#documentação)

## Funcionalidades

| Área             | App do cliente                                              | Painel do gestor                                                               |
| ---------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Conta            | Cadastro, login, perfil, logout e recuperação de senha      | Login restrito a gestor/dono, logout e recuperação de senha                    |
| Catálogo         | Serviços e profissionais ativos, com preço e duração        | CRUD de serviços, profissionais e habilitações por serviço                     |
| Disponibilidade  | Busca de horários por serviço, profissional e data          | Expediente semanal e bloqueios excepcionais                                    |
| Agendamentos     | Confirmação, próximos, histórico e detalhes próprios        | Agenda diária, filtros, paginação, criação manual e detalhe da reserva         |
| Ciclo da reserva | Cancelamento e reagendamento da própria reserva, com prazos | Cancelar/reagendar com motivo; encerrar como concluído ou não compareceu       |
| Clientes         | —                                                           | Cadastro e CRUD de clientes, anotações, pagamentos e histórico de atendimentos |
| Visão geral      | —                                                           | Dashboard com contadores, prévia da agenda, top serviços e ganho do dia        |
| Falhas de rede   | Recuperação de tentativa incerta de criação/alteração       | Recuperação da alteração incerta enquanto a página está aberta                 |

As interfaces tratam estados de carregamento, vazio, erro e recuperação, com rótulos de acessibilidade. Múltiplas unidades estão implementadas: a API separa dados e acesso por unidade, o painel tem seletor de unidade e a tela Unidades (dono), e o app pede a unidade quando a rede tem mais de uma.

## Arquitetura

```mermaid
flowchart LR
    Cliente[Cliente — App Expo] -->|REST / Bearer| API[API NestJS]
    Gestor[Gestor — Painel Next.js] -->|REST / Cookies HttpOnly| API
    API -->|Prisma / transações| Banco[(PostgreSQL)]
    API -->|SMTP de desenvolvimento| Mailpit[Mailpit]
```

A **API é a autoridade** de identidade, permissões, preços, duração, disponibilidade e status. App e painel consomem contratos HTTP e mantêm componentes próprios, sem importar o schema Prisma nem reproduzir as regras de agenda. O backend é um monólito modular (um PostgreSQL, sem microsserviços, filas ou infraestrutura paga).

```text
apps/
├── mobile/   # App Expo (expo-router, TanStack Query, SecureStore)
├── web/      # Painel Next.js (App Router, shadcn/ui, TanStack Query)
└── api/      # NestJS + Prisma: regras, migrações e testes
infra/        # Compose: PostgreSQL e Mailpit
docs/         # Arquitetura, sessões e OpenAPI exportado
```

| Camada       | Tecnologias                                                 |
| ------------ | ----------------------------------------------------------- |
| Mobile       | React Native 0.83, Expo SDK 55, Expo Router, TanStack Query |
| Web          | Next.js 16, React 19, App Router, shadcn/ui, Tailwind v4    |
| API          | NestJS 11, TypeScript estrito, Zod                          |
| Persistência | PostgreSQL 17.7, Prisma 7                                   |
| Autenticação | Sessões opacas, Argon2id, Expo SecureStore                  |
| Contrato     | OpenAPI, Swagger UI, Postman                                |
| Qualidade    | Biome, node:test, GitHub Actions                            |

## Decisões técnicas

As justificativas completas estão em [docs/architecture.md](docs/architecture.md). Em resumo:

- **Agendamentos sem sobreposição.** Criação e alterações usam transações e locks de cliente e profissional; o PostgreSQL aplica _exclusion constraints_ (`btree_gist`) por profissional e por cliente. Intervalos são semiabertos (início incluso, fim exclusivo). Uma consulta prévia não reserva o horário — o banco é a garantia final de consistência.
- **Idempotência e recuperação após timeout.** Criação, cancelamento e reagendamento exigem `Idempotency-Key` ligada a usuário, operação e conteúdo; repetir com conteúdo diferente retorna 409. Uma resposta perdida é recuperada reusando a mesma chave, sem duplicar a ação.
- **Sessões e autorização.** Senhas Argon2id, tokens opacos guardados como hash SHA-256, acesso de 15 min e refresh de 7 dias com rotação e revogação. App em memória + SecureStore; painel com cookies HttpOnly/SameSite Strict e Origin exigido nas escritas. Cadastro público é sempre `CLIENT`; gestor vem do seed local. Detalhes em [docs/session.md](docs/session.md).
- **Datas e dinheiro.** Instantes em UTC; expediente, bloqueios e datas civis no fuso IANA da unidade. Dinheiro em centavos inteiros. O painel atualiza a agenda por ação, ao focar e a cada 30 s.

## Como rodar

**Pré-requisitos:** Node **24.17.0** ([.nvmrc](.nvmrc)), pnpm **11.8.0**, Docker com Compose v2 e, para o app, Android Emulator ou Expo Go (SDK 55). Nenhum serviço pago é necessário.

```bash
nvm use && npm i -g pnpm@11.8.0
pnpm install --frozen-lockfile
pnpm env:setup            # cria os .env a partir dos exemplos (não sobrescreve)
pnpm db:up && pnpm db:migrate && pnpm db:seed
pnpm dev                  # api + web + mobile (ou dev:api / dev:web / dev:mobile)
```

| Serviço     | Endereço                     |
| ----------- | ---------------------------- |
| Painel web  | http://localhost:3000        |
| API (saúde) | http://localhost:3001/health |
| Swagger UI  | http://localhost:3001/docs   |
| Mailpit     | http://localhost:8025        |

**Acessos do seed** (fictícios, só para desenvolvimento local):

| Perfil   | Acesso                                                                         |
| -------- | ------------------------------------------------------------------------------ |
| Gestor   | `gestor@barbearia.test` · `Gestor-local-2026!`                                 |
| Dono     | `dono@barbearia.test` · `Dono-local-2026!` (todas as unidades)                 |
| Clientes | 8 contas com histórico (ex.: `joao.alves@example.com`) · `Cliente-local-2026!` |

O painel aceita gestor/dono; o app, somente cliente. O seed usa IDs fixos, preserva edições/desativações existentes e é desabilitado em produção.

Em Android Emulator, use `EXPO_PUBLIC_API_URL=http://10.0.2.2:3001`; em aparelho físico, o IP do computador na mesma rede. O PostgreSQL local usa a porta **5434** no host. Demais variáveis e ajustes de porta estão nos `.env.example` de cada app.

## Testes e qualidade

```bash
pnpm check             # lint + tipos + testes unitários (igual ao CI)
pnpm test:integration  # API compilada contra PostgreSQL e SMTP reais
pnpm build             # build dos três projetos
```

Concorrência, transações e idempotência são verificadas com PostgreSQL real; recuperação de senha, com SMTP local (Mailpit). Os testes de integração criam dados próprios e os removem ao terminar, sem redefinir o banco. O [CI](.github/workflows/ci.yml) sobe o banco, aplica migrações/seed e roda `check`, integração, comparação do OpenAPI e build.

## Implementações futuras

O projeto está em andamento. Já implementado: autenticação, catálogo, disponibilidade, ciclo completo da reserva nos três apps, operação do painel, múltiplas unidades, e gestão de clientes com pagamentos e dashboard. Próximos passos:

- **Dashboard.** Evoluir com faturamento por período e por profissional, além dos contadores atuais.
- **Agendamento pelo cliente.** Dedicar uma tela de agendamento no app, com fluxo de escolha e revisão mais completo.
- **Avaliações.** Permitir que o cliente avalie o atendimento (nota e comentário) após a conclusão.
- **Painel do superadministrador.** Área de administração da rede acima do gestor/dono, para gerir unidades, contas e configurações globais.
- **Segurança.** Testes de vulnerabilidade e revisão de segurança (autorização, sessões, injeção, rate limiting).
- **Publicação.** Deploy do painel e da API, APK/AAB assinado (perfis EAS preparados) e suporte iOS.
- **E-mail de produção.** Provedor SMTP real, remetente autorizado e URLs HTTPS — hoje só Mailpit local.
- **Validação em aparelho.** Testes visuais, de acessibilidade e de armazenamento nativo (SecureStore) em emulador/dispositivo Android.
- **Fora do escopo atual:** pagamentos integrados, marketplace, notificações push e atendimento imediato sem antecedência mínima.

Decisões, custos e limites conhecidos ficam registrados por data em [docs/architecture.md](docs/architecture.md).

## Documentação

| Referência                                     | Conteúdo                                                 |
| ---------------------------------------------- | -------------------------------------------------------- |
| [Arquitetura e decisões](docs/architecture.md) | Escopo, responsabilidades, regras, alternativas e custos |
| [Autenticação e sessões](docs/session.md)      | Expiração, rotação, cookies, CSRF e rate limiting        |
| [Contrato OpenAPI](docs/openapi.json)          | Rotas geradas a partir de controllers e schemas Zod      |
| [Guia Postman](postman/README.md)              | Importação e execução dos cenários da collection         |
| [Diretrizes de desenvolvimento](AGENTS.md)     | Convenções e limites de manutenção                       |

O Swagger UI (`/docs`) é só consulta e existe apenas em desenvolvimento. Para atualizar o contrato: `pnpm docs:openapi`.
