# Revisão integrada — app, painel e API

## Alcance e evidência

Esta revisão cobre o escopo já implementado: catálogo, expediente, autenticação, disponibilidade, criação, consulta, reagendamento, cancelamento e operação diária do gestor. Não acrescenta funcionalidades de produto.

O fluxo sequencial está em [integrated-flow.test.mjs](../apps/api/test/integrated-flow.test.mjs). Ele executa os clientes TypeScript reais de sessão/agendamento do app e catálogo/agendamento do painel contra a API Nest compilada, com PostgreSQL real. No Node, um adaptador de teste representa o envio dos cookies e Origin do navegador. O armazenamento mobile é substituído por memória. Isso **não equivale a executar as telas em navegador ou Android**.

O relógio de disponibilidade é controlado apenas no teste, permitindo chegar ao início do atendimento sem aguardar horas. A API executa a transição de status; o teste não altera a reserva diretamente para concluí-la. A criação do gestor de teste e a expiração forçada de acesso são preparação/injeção de falha, não operações oferecidas ao usuário.

## Fluxo executado

| Etapa                                                  | Execução e verificações                                                                                                                                                                  |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Gestor configura serviço, profissional e expediente | Cliente HTTP do painel chama criação de serviço/profissional e configuração semanal; consulta pública confirma dados e horários                                                          |
| 2. Cliente agenda pelo app                             | SessionClient e createAppointment enviam a confirmação; a resposta é truncada **depois do commit** para simular perda de conexão; a recuperação mantém uma reserva e um evento           |
| 3. Gestor visualiza no painel                          | Cliente HTTP do painel consulta agenda e detalhe, confirma o mesmo ID e o evento CREATED; a listagem não expõe telefone/e-mail/histórico                                                 |
| 4. Cliente reagenda                                    | Cliente mobile altera o horário; nova consulta confirma liberação do anterior, ocupação do destino e detalhe atualizado no painel                                                        |
| 5. Cliente cancela                                     | Próximos ficam vazios, histórico mostra CANCELLED e disponibilidade volta a oferecer o intervalo                                                                                         |
| 6. Outro cliente ocupa o horário                       | Segundo SessionClient confirma exatamente o destino liberado; o primeiro cliente não consegue consultar a reserva alheia; acesso expirado do segundo renova automaticamente              |
| 7. Gestor cria balcão e conclui                        | Contato coincide com telefone de cliente, mas permanece sem vínculo; encerramento futuro retorna 409; no início a conclusão registra responsável e estado, sem duplicar evento no replay |

A suíte HTTP existente complementa o fluxo com concorrência, conflitos de cliente/profissional, snapshots, catálogo desativado, limites exatos de prazo, Origin, papéis e estados finais.

## Problemas encontrados e correções

| Problema                                                                                       | Correção                                                                                                                                                                  | Proteção/verificação                                                                                                  |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Criação mobile apagava a tentativa em erro 5xx                                                 | Preserva chave/corpo em falhas desconhecidas e limpa somente em sucesso ou erro HTTP determinístico                                                                       | Teste mobile de 503 e recuperação com a mesma chave                                                                   |
| JSON de sucesso interrompido virava objeto vazio                                               | Transportes autenticados tratam como resultado incerto; consultas públicas apresentam erro e retry                                                                        | Testes dos transportes e falha injetada após commit no fluxo integrado                                                |
| Dois envios podiam competir para gravar chaves no SecureStore                                  | Uma mutação em andamento por cliente; criação e alteração incertas bloqueiam outra intenção                                                                               | Testes de dois envios simultâneos e bloqueio entre operações                                                          |
| Troca de conta durante leitura do armazenamento podia enviar uma intenção antiga na conta nova | A intenção captura a identidade antes de ler o armazenamento e confere antes do envio                                                                                     | Teste de troca de conta com leitura atrasada; requisição não é enviada                                                |
| Tentativa de criação permanecia após logout/troca de conta                                     | Limpeza conjunta das tentativas de criação e alteração                                                                                                                    | Teste de saída e descarte de resposta antiga                                                                          |
| Renovação desmontava/esvaziava formulários                                                     | Renovação mobile mantém a tela autenticada; painel oculta a área durante verificação sem desmontar a mesma conta; logout/invalidação definitiva continuam removendo dados | Testes de estados da sessão; revisão de código da renderização. Preservação visual ainda requer dispositivo/navegador |
| Revalidação expirada podia substituir anonymous por error                                      | Mantém o estado anônimo após revogação/expiração definitiva                                                                                                               | Teste mobile de expiração durante uso                                                                                 |
| Tela de revisão/detalhe/expediente sem retry adequado                                          | Botões de nova consulta; expediente não permite salvar uma configuração vazia quando a carga inicial falhou; erros de lista não aparecem como vazio confirmado            | Revisão de código; telas ainda não executadas                                                                         |
| Voltar da revisão apagava o profissional escolhido                                             | Refetch invalida slots, mas conserva data e profissional ainda elegível                                                                                                   | Revisão de código; teste visual de voltar pendente                                                                    |
| Respostas antigas de listas/detalhes podiam sobrescrever tela atual                            | Gerações de consulta descartam resultados de foco/rota anteriores                                                                                                         | Revisão de código e proteção de sessão já testada                                                                     |
| Alterar catálogo/expediente não atualizava imediatamente os consumidores do painel             | Evento local de invalidação atualiza agenda/avisos/catálogo do formulário; consultas do app continuam revalidando ao ganhar foco                                          | Teste do evento em sucesso, leitura e falha; integração consulta novamente os resultados reais                        |
| Agenda trazia contatos e histórico completo em todas as linhas                                 | Projeção resumida em agenda/atenção; dados completos somente no detalhe autorizado                                                                                        | Assertivas no fluxo integrado e OpenAPI regenerado                                                                    |
| Grades podiam exceder largura com fontes maiores                                               | Mínimos de coluna limitados à largura disponível, campos encolhíveis, quebra de texto e botões sem altura fixa                                                            | Revisão CSS; cálculo de contraste. Zoom/reflow em navegador pendente                                                  |

Depois de uma escrita confirmada, o painel usa o resultado recebido para exibir sucesso/detalhe, sem transformar a falha de uma consulta posterior em “envio incerto”. O app oferece recuperação da tentativa mesmo quando a lista precisa de retry. Formulários e tentativas permanecem em memória; não adicionamos armazenamento de perfis ou rascunhos privados em Web Storage.

## Acessibilidade e interface

Foram revisados em código rótulos associados aos campos, grupos/legendas, botões nativos, mensagens com role alert/status, foco visível e tamanho mínimo dos controles. O app mantém fontes escaláveis, mínimo de altura em vez de altura fixa, ajuste de teclado no iOS e informa o estado selecionado de profissionais/horários ao leitor de tela. O teste em Android continua necessário.

Contraste estático calculado a partir das cores declaradas, sobre branco: texto `#18211f` 16,46:1; botão `#174c3d` 9,82:1; link `#14513e` 9,23:1; erro `#9f2020` 7,77:1; foco `#926000` 5,39:1. Controles desabilitados usam fundo próprio em vez de reduzir a opacidade de todo o conteúdo. Esses cálculos não certificam a interface renderizada: sobreposição, foco real, zoom e configurações do sistema não foram observados.

## Segurança e logs

As chamadas de gestão continuam protegidas por ManagerGuard e Origin nas escritas por cookie. Cadastro público continua CLIENT, identidade do app vem da sessão e balcão não gera conta. As respostas do cliente não incluem contato de outros clientes nem eventos de gestão. Agenda/atenção agora retornam apenas nome/ID do cliente ou nome do contato de balcão; telefone, e-mail e eventos ficam no detalhe protegido e na resposta da escrita pertinente.

A busca de logs no código de produção encontrou somente mensagens genéricas de inicialização, erro interno e falha SMTP. Não há logs adicionados de corpo, senha, token ou contato. A revisão é do código versionado; não é uma auditoria de logs de hospedagem, proxies ou serviços externos.

## Verificações executadas

- Instalação com `pnpm install --frozen-lockfile`; o lockfile inclui o runner TypeScript do painel na mesma versão já usada no workspace, sem nova dependência de produção.
- `pnpm db:up`, `pnpm db:validate` e `pnpm db:migrate` com PostgreSQL/Mailpit locais. A revisão não introduziu nova migração.
- `pnpm check`: Biome, tipos dos três projetos e testes unitários da API, app e transportes do painel.
- `pnpm test:integration`: 47 testes com PostgreSQL real, incluindo a sequência descrita acima e falha de resposta após commit.
- `pnpm docs:openapi`: contrato regenerado pelas rotas/schemas, com as projeções de resumo e detalhe separadas.
- `pnpm build`: API, painel e exportação Android; o resultado de build é apenas uma das verificações.

Comandos que precisavam do Docker, conexão ao PostgreSQL ou cache do pnpm foram executados fora do sandbox após a restrição ser constatada. Não foram removidos volumes nem redefinido o banco. Os testes removem somente seus registros fictícios.

## Ambiente indisponível e aceite pendente

A ferramenta de interação não encontrou apps ou navegadores conectados. O ADB, consultado fora do sandbox, não encontrou dispositivos anexados. Existem configurações locais de emulador, mas não havia sessão Android conectada para interação.

Portanto, **não foram executados**: cliques e navegação reais de ponta a ponta, TalkBack/VoiceOver, percurso por teclado no painel, foco após erros, teclado virtual em aparelho, fontes ampliadas nas telas nativas, zoom/reflow do painel em larguras diferentes e persistência real no SecureStore/KeyStore. A implementação foi revisada e corrigida nesses pontos, mas essas partes não estão validadas visualmente.

Para concluir o aceite visual, executar as sete etapas em um navegador e Android conectados, repetir com conexão interrompida após envio, expirar sessão durante preenchimento e voltar das revisões sem perder campos. Repetir com leitor de tela, teclado e fontes/zoom ampliados. Não usar apenas build ou o teste HTTP como evidência de que as telas passaram.
