# Painel web — implementação do Figma

Referência: [Barber / Telas](https://www.figma.com/design/6qoSNqawPN5qEI2Hjn8tzJ/Barber?node-id=4-3). O nó `4:3` é uma página, não um frame. A implementação começou pela Agenda `17:339` e seus componentes compartilhados; o autor confirmou a continuação para todas as telas dessa página.

## Telas e integração

| Área          | Referências principais             | Comportamento                                                                                                                                        |
| ------------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Base          | `12:7`, `17:340`, `17:390`         | Sidebar de 232 px, cabeçalho, Manrope local, margens de 32 px, navegação interna e perfil real                                                       |
| Agenda        | `17:339`, `20:1709`, `21:2148`     | Grade por profissional e lista, filtros, paginação, busca local na página, horários no fuso da unidade, expediente e bloqueios da API                |
| Agendamentos  | `18:891`, `18:1337`                | Criação manual e detalhe em drawer, consulta de slots, cancelamento, reagendamento, conclusão/falta e recuperação idempotente existentes             |
| Serviços      | `35:2466`, `36:3035`, `36:3715`    | Busca e situação locais, ordenação por nome, menu, formulário em drawer, confirmação de desativação, reativação e contagens de reservas preservadas  |
| Profissionais | `39:4205`, `40:4674`, `40:5489`    | Busca, situação, menu, formulário, habilitações e desativação sem excluir registros                                                                  |
| Expediente    | `42:5956`                          | Seleção de profissional, dias e intervalos, validação visual de término/sobreposição, descarte e salvamento pelo PUT existente                       |
| Bloqueios     | `45:8623`, `45:8914`, `45:10005`   | Aba com lista, novo bloqueio em drawer e remoção confirmada; preserva o expediente e usa o mesmo contrato de configuração                            |
| Configurações | `47:9697`                          | Nome, telefone, endereço e fuso editáveis; políticas aprovadas em cartão somente leitura                                                             |
| Perfil        | `50:10288`                         | Nome e telefone por `PATCH /auth/me`, e-mail imutável, atualização da sidebar, logout confirmado                                                     |
| Autenticação  | `52:10716`, `52:11036`, `52:11121` | Login, senha visível/oculta, falhas reais, envio neutro de recuperação, nova senha/confirmacão, link inválido e sucesso somente após resposta da API |

Nenhum endpoint ou migração foi adicionado. A migração posterior para componentes shadcn/ui sobre Radix e Tailwind v4 acrescenta dependências somente ao projeto web, conforme a decisão registrada em architecture.md. Preços continuam em centavos: o formulário recebe reais e converte antes do envio. Dados da API nunca são substituídos pelos nomes, reservas ou datas ilustrativos do Figma.

A grade não mostra cancelados como ocupação; esses registros continuam na lista. A linha do horário atual é apenas apresentação, usa o fuso da unidade e não decide disponibilidade ou permissões. Consultar a agenda não garante um horário: o formulário consulta slots por serviço/profissional e a API revalida a confirmação.

A paginação é preservada. A grade exibe a página consultada e informa quando há outras páginas, sem apresentar sua contagem por coluna como total completo do dia. A busca por cliente na tabela é identificada como busca **nesta página**; o endpoint de agenda não oferece busca por nome. A lista de atenção fica em “Status, atualização e avisos”, mantendo acesso aos alertas globais sem ocupar permanentemente a grade.

## Diferenças decorrentes do contrato existente

- **Foto de profissional:** o contrato não tem upload nem campo de foto. O controle aparece desabilitado com a dependência explícita; iniciais são usadas nos registros. Não existe falso envio.
- **Endereço:** a API guarda um endereço completo. O cartão mantém um campo único, em vez de inventar persistência independente para CEP, bairro, cidade, UF e complemento.
- **Telefone nas linhas da agenda:** a projeção de resumo não contém telefone/e-mail. A lista mostra o nome; os contatos permanecem disponíveis no detalhe autorizado.
- **Limites dos formulários:** são preservados os limites reais da API (serviço: 1–1440 minutos, descrição e apresentação até 2000 caracteres). Os limites menores ilustrativos do desenho não alteram a regra existente.
- **Recuperação de senha:** a senha exige 12–128 caracteres e o link vale 15 minutos, conforme a implementação; não foram copiados os exemplos de 8 caracteres/30 minutos do Figma. Reenvio continua sujeito ao rate limiting real, sem contagem regressiva inventada.
- **Horário vazio na grade:** o atalho de hover/foco abre a criação com profissional, data e horário pretendido. Ele representa apenas um ponto visual não ocupado na página consultada, sem prometer disponibilidade. O formulário exige escolher serviço e consultar a API; só seleciona o horário pretendido se ele existir na resposta de slots. Início UTC nunca é fabricado no cliente. Setas, Home e End percorrem esses atalhos sem adicionar cada quarto de hora à ordem de Tab.
- **Bloqueios:** o contrato retorna todos os bloqueios, sem paginação ou filtro temporal. A tela os identifica como “cadastrados”, sem afirmar que todos são futuros.

As ações extras já implementadas — reagendamento, histórico, avisos de desativação, conta/balcão e resultado incerto — permanecem disponíveis mesmo quando não estão exemplificadas no frame padrão. Os estados de erro, carregamento, envio e sucesso correspondem a respostas reais; não há seleção de um “estado de demonstração” no produto.

## Responsividade e acessibilidade

Os frames fornecidos são desktop, 1440 × 1024. Sem referência responsiva, a adaptação usa quebra das ferramentas em larguras intermediárias, navegação superior compacta abaixo de 760 px, cartões de formulário em uma coluna e linhas das tabelas empilhadas com rótulos. A grade mantém as colunas e permite filtrar por profissional ou alternar para Lista. O drawer ocupa toda a largura no mobile. Essa adaptação é uma decisão de implementação, não uma versão mobile fornecida pelo designer.

Os diálogos usam Sheet/AlertDialog do shadcn/ui sobre Radix, com foco restrito, Escape e retorno ao controle de origem. Formulários de edição têm proteção de descarte; configurações, perfil e expediente expõem alterações pendentes. A revalidação oculta o conteúdo privado do diálogo e mantém o formulário em memória para a mesma conta; uma mensagem pública de verificação e um botão de tentar novamente continuam disponíveis no modal. Logout ou sessão definitivamente inválida removem o conteúdo privado. Não há novos dados privados em Web Storage.

Botões de ícone têm nome acessível; situações têm texto e ícone; há link para pular a navegação, foco visível, campos rotulados e mensagens de estado. SVGs originais são locais e decorativos nos controles, com dimensões preservadas. A exceção de lint dos SVGs exportados mantém os arquivos sem alterações; a semântica é dada no componente chamador.

## Verificação

- Instalação com `pnpm install --frozen-lockfile` e preparação não destrutiva de ambientes.
- PostgreSQL/Mailpit locais saudáveis; schema válido e seis migrações versionadas já aplicadas, sem pendências.
- `pnpm check`: lint, tipos e os oito arquivos de testes existentes aprovados.
- `pnpm build`: API, web e exportação Android aprovados.
- `pnpm test:integration`: 48 testes aprovados com PostgreSQL real. Há aviso preexistente do driver `pg` sobre queries simultâneas; não impediu a execução.
- Chromium local: capturas em 1440 × 1024, 1024 × 900 e 390 × 844; comparação da composição com os frames do Figma. As telas usam os dados fictícios já presentes no banco local, que diferem dos exemplos do desenho.
- Inspeção de todas as áreas, drawers de criação, abas de expediente/bloqueios, login, recuperação e link inválido. Nenhuma imagem quebrada ou rolagem horizontal da página nas larguras verificadas.

As verificações por navegador não substituem testes manuais com leitor de tela. O resultado não é uma certificação de acessibilidade nem uma comparação pixel a pixel de todos os estados e todas as combinações de dados.

Salvamento real de serviço pelo formulário foi conferido sem mudar os valores: o payload preservou os dados e a interface mostrou sucesso somente após a resposta da API. Com uma falha induzida somente na consulta de sessão, o drawer foi ocultado, seu rascunho permaneceu em memória e ele foi reaberto após a revalidação. Confirmações de descarte do drawer e de navegação foram exercitadas no Chromium.

O atalho de horário da grade foi exercitado no navegador: abriu o drawer com a data pretendida e selecionou 09:00 somente depois de a consulta real de slots retornar esse horário. A confirmação permaneceu desabilitada sem a seleção explícita de cliente.

Na versão compilada, uma consulta de agenda bloqueada durante troca de data exibiu erro sem reapresentar a grade da data anterior; após restabelecer a consulta, a grade correta voltou e o erro foi removido.


## Migração para shadcn/ui e Tailwind

Os componentes adaptados do registro oficial e sua licença ficam em `apps/web/components/ui`. A grade da agenda e a composição permanecem próprias, com ícones, tipografia, medidas e cores preservados. Inputs, textareas e botões são reutilizados nas telas; o Switch mantém a submissão nativa; expediente usa Tabs; ações do catálogo usam DropdownMenu; drawers usam Sheet e confirmações usam AlertDialog. Os selects nativos e o transporte de dados permanecem existentes, sem nova biblioteca de formulários.

A validação em Chromium conferiu abertura e fechamento do menu por teclado, retorno de foco, contenção do foco no Sheet, foco na ação segura do AlertDialog, estado ligado/desligado em `FormData`, detecção de rascunho, falha/revalidação da sessão sem perder dados, remoção do bloqueio de ponteiro ao fechar e troca das abas por setas. Foram comparadas capturas de login e catálogo antes/depois na mesma resolução, além de verificadas larguras de 1440, 1024 e 390 px. A captura estática de login permaneceu idêntica na comparação de pixels; isso não equivale a uma certificação de todos os estados de todas as telas.
