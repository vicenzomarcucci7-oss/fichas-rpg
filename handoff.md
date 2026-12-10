# Handoff — Fichas RPG

Atualizado em 10/12/2026 (2ª atualização do dia: versão instalável para Windows). Repositório: `vicenzomarcucci7-oss/fichas-rpg`.
Branch principal: `main`. O trabalho do desktop está na branch `claude/zealous-pascal-6npll0` (ainda não mesclada na `main`).

## Objetivo

App em português para montar fichas de **D&D 5e** e **Ordem Paranormal**: com cálculos automáticos, PDF exportado no modelo da mesa, livros enviados pelo usuário e IA opcional.

O dono do projeto não programa. Ele usa Windows 11 e roda o app pelo Docker (`iniciar.bat`).

Pedido mais recente do dono, ainda em andamento:

1. ~~Commit com as cores novas (preto e vermelho).~~ Feito.
2. ~~Aba de rolar dados na criação da ficha.~~ Feita.
3. ~~Tela para cadastrar a chave de IA.~~ Feita.
4. **Versão instalável para Windows, leve, como um "software"**, mantendo o site para quem não tem PC. **Implementada** (ver "Aplicativo desktop" abaixo).

## Estado atual

- `main` está no commit `abcff74` (versão Docker/site).
- A versão desktop está na branch `claude/zealous-pascal-6npll0` (último commit listado em "Aplicativo desktop"). **Não foi mesclada na `main`**: isso depende do dono.
- Testes na `main` (antes do desktop):
  - `npm test`: 23 de 23 passam.
  - `npm run e2e`: 72 de 72 verificações passam.
  - `npx tsc --noEmit`: sem erros.
  - `npm run build`: ok.
- No PC do dono, o app roda pelo Docker em `localhost:3000`. Para ter as novidades, ele precisa baixar a versão nova e rodar o `iniciar.bat` de novo.
- O projeto não tem configuração de ESLint. O `npx eslint` falha por isso, não por erro no código.

## Histórico de commits

| Commit | O que mudou |
|---|---|
| `c2f035c` | Aplicação inteira: fichas, regras, PDF, biblioteca e IA. |
| `f2ed558` | Docker e `iniciar.bat`/`parar.bat` para rodar com um clique no Windows. |
| `3999b56` | Primeiro visual novo (pergaminho/dossiê). Foi substituído. |
| `184fadd` | **Visual preto e vermelho no site todo**, texto mais legível e fontes próprias em `public/fonts`. Todos os textos foram conferidos: nenhum abaixo do contraste mínimo de acessibilidade (WCAG). |
| `abcff74` | **Aba "Rolar dados"** e **tela Configurações** (chave de IA), com testes. |

## Arquivos mexidos por último (commit `abcff74`)

**Dados**
- `src/rules/dice.ts`: lógica das rolagens.
  - Aleatoriedade segura (`crypto.getRandomValues`).
  - Expressões como `2d6+3`.
  - d20 com vantagem e desvantagem; 4d6 descartando o menor.
  - Teste de Ordem Paranormal: um d20 por ponto do atributo, fica o maior; com atributo 0, rola 2d20 e fica o menor.
- `src/components/editor/DicePanel.tsx`: painel visual.
  - "Usar nos atributos" grava `build.abilityMethod="rolado"` e `baseAbilities`.
  - "Usar como vida rolada" grava `hpMethod="rolado"` e `hpRolls`.
- `src/components/editor/SheetEditor.tsx`: etapa `dados` e botão "Rolar dados" no topo da ficha.
- `tests/dice.test.ts`: testes unitários das rolagens.

**Configurações de IA**
- `src/lib/settings.ts`: lê e grava `STORAGE_DIR/.config/ia.json` (permissão 0600).
  - `effectiveAi()` decide qual chave usar: a da tela vence a do `.env`.
  - A tela só pode gravar com `LOCAL_SETTINGS=1`.
- `src/app/api/settings/ai/route.ts`
  - GET devolve o estado, sem a chave: só os 4 últimos caracteres.
  - PUT salva, troca o modelo ou remove a chave.
- `src/app/api/settings/ai/test/route.ts`: testa a chave com `models.retrieve`, sem gastar tokens. As mensagens de erro são em português.
- `src/app/configuracoes/page.tsx` e `src/components/AiSettingsForm.tsx`: a tela.
- `src/lib/ai/service.ts`: passa a usar `effectiveAi()`.
- `src/app/layout.tsx`: link "Configurações" no menu.
- `docker-compose.yml`: `LOCAL_SETTINGS: "1"`.
- `.env.example`: `LOCAL_SETTINGS="0"`, documentado.

**Testes e documentação**
- `e2e/flow7-dados-config.mjs`: novo fluxo de navegador, com 13 verificações.
- `e2e/run-e2e.mjs`: o fluxo 7 entrou na lista padrão.
- `README.md`: novas seções "Rolar dados" e "Configurar a IA" (pela tela).

## Como rodar e testar (desenvolvimento, Linux)

```bash
service postgresql start
```

```bash
npm run build && npm run start:all
```

```bash
npm test
```

```bash
npm run e2e
```

O servidor precisa estar ligado, com `LOCAL_SETTINGS=1` no `.env`, para o `npm run e2e` funcionar.

## Plano original da versão desktop (executado; ver "Aplicativo desktop")

Plano combinado (executado em 10/12/2026, com as mudanças descritas na seção seguinte):

1. **Electron** numa pasta `desktop/`, abrindo o app numa janela própria, sem navegador nem Docker.
2. **Next com `output: "standalone"`**, ligado só por variável de ambiente, para não quebrar o `next start` do Docker.
3. **Banco embutido:** pacote npm `embedded-postgres`, com os dados em `app.getPath("userData")`.
   - Aplicar as migrações do Prisma direto pelo SQL.
   - Rodar o seed na primeira abertura.
4. **Worker** (indexação de livros) empacotado com esbuild e iniciado junto.
5. `LOCAL_SETTINGS=1` no desktop, para a tela Configurações funcionar.
6. **OCR** (tesseract/poppler) fica opcional no Windows e fora do pacote, para ser leve. O PDF com texto continua funcionando.
7. **Instalador `.exe`:** gerado por um workflow do GitHub Actions em `windows-latest` com electron-builder (NSIS).
   - (Na época o token do `gh` estava inválido; agora funciona e o workflow é acompanhado daqui.)
8. **Testar no Linux** com Playwright `_electron` antes de enviar.
9. **README:** seção "Instalar no Windows", sem jargão.
10. **Avisar o dono do tamanho real:** estimativa era 150–200 MB; o instalador medido tem 146 MB e ocupa ~456 MB instalado.

Também em aberto: o dono ainda vai decidir sobre hospedagem (Cloudflare Tunnel/Tailscale ou um servidor alugado) para quem não tem PC.

## Aplicativo desktop (Windows) — 10/12/2026

### O que existe

- **Pasta `desktop/`** com o aplicativo Electron (45.7.0). Ele abre o mesmo site numa janela própria, sem Docker e sem navegador.
- **Banco PostgreSQL 16 embutido** (binários do pacote `@embedded-postgres/windows-x64`, versão 16.16.0-beta.19 — todas as versões desse pacote têm o rótulo "beta", mas o PostgreSQL dentro é o 16.16 normal).
  - Não usamos o pacote "embrulho" `embedded-postgres`: no Windows ele desliga o banco com `taskkill /f` (pode corromper dados). O nosso código usa `pg_ctl start/stop -m fast`.
  - O banco escuta só em `127.0.0.1`, numa porta livre escolhida na hora, com senha aleatória (scram-sha-256).
- **Servidor do site**: Next em modo `standalone`, ligado só com `NEXT_OUTPUT_STANDALONE=1` (pasta `.next-desktop`). O `next build` normal e o Docker não mudaram.
- **Processador de livros (worker)**, seed e importação: empacotados com esbuild em `desktop-scripts/*.cjs`. Rodam com o próprio Node do Electron (`ELECTRON_RUN_AS_NODE=1`).
- **Migrações**: aplicadas pelo próprio app (`desktop/main/migrate.js`), lendo os `migration.sql` do Prisma e gravando a tabela `_prisma_migrations` no formato do Prisma. Antes de aplicar migração nova, copia o banco para `copias-de-seguranca/` (guarda as 3 últimas).
- **Seed** roda só na primeira abertura.
- **Chave de IA**: `LOCAL_SETTINGS=1` no desktop. O `ia.json` é criptografado (AES-256-GCM); a chave dessa criptografia fica protegida pelo `safeStorage` do Windows (DPAPI).
- **OCR** (Tesseract/Poppler) não vem no instalador. Se o dono instalar o Tesseract em `C:\Program Files\Tesseract-OCR`, o app usa. PDFs com texto funcionam sem OCR.
- **Tela de abertura** preta e vermelha com as etapas reais ("Preparando seus arquivos...", "Carregando seus personagens...", "Preparando a biblioteca...", "Finalizando a inicialização..."). Se algo falha: tela de erro em português com "Tentar novamente", "Abrir registros" e "Fechar".
- **Segurança da janela**: `contextIsolation`, `sandbox`, sem `nodeIntegration`, só navega no próprio endereço local, links externos abrem no navegador, sem corretor ortográfico (evita downloads do Google), sem telemetria.
- **Uma instância só**: abrir de novo traz a janela existente para frente.
- **Processos internos** encerram junto com o app, mesmo fechado à força (o `child-launcher.js` vigia o app principal). Se sobrar algo, a próxima abertura encerra (`desktop/main/leftovers.js`, arquivo `config/processos.json`).
- **Menu Arquivo → "Trazer dados da versão Docker..."**: importa a pasta gerada pelo `exportar-dados.bat`. Só funciona com o app vazio, confere o SHA-256 de cada PDF e faz tudo numa transação. Não copia a chave de IA nem sessões.

### Onde ficam os dados do usuário (Windows)

`%APPDATA%\Fichas RPG\` → `banco\`, `arquivos\` (PDFs), `config\` (`desktop.json` com senha do banco e segredos; `processos.json`), `registros\` (logs), `copias-de-seguranca\`. A desinstalação **não apaga** essa pasta.

### Instalador

- `Fichas-RPG-Setup-1.0.0.exe`, NSIS, português, instala só para o usuário (sem pedir administrador), atalhos na Área de Trabalho e no Menu Iniciar, sem atualização automática.
- **Sem assinatura digital**: o Windows SmartScreen mostra aviso ("Mais informações → Executar assim mesmo"). Assinar exige um certificado pago — decisão do dono.
- O PostgreSQL precisa do runtime do Visual C++. As DLLs (`vcruntime140.dll`, `vcruntime140_1.dll`, `msvcp140.dll`) são copiadas para junto do PostgreSQL no empacotamento (`desktop/scripts/after-pack.cjs`).
- Gerado pelo workflow **"Instalador Windows"** (`.github/workflows/instalador-windows.yml`): roda em `windows-latest` ao rodar manualmente, em tags `v*` e em pushes nas branches `claude/**` que mexem no desktop. O `.exe` e o `.sha256` saem como artefato `Fichas-RPG-instalador-windows` (30 dias) na página da execução. **Não publica Release.**
- O `actions/checkout` não funciona com repositório SHA-256; o workflow faz o checkout com `git init --object-format=sha256`.

### Dados do Docker

- `exportar-dados.bat` (na raiz) exporta tudo do Docker para a pasta `dados-exportados` (só lê; não altera o Docker). Workflow "Verificar Docker" testa isso num Linux do GitHub.
- O app desktop começa **vazio**. Docker e desktop não se sincronizam: são bancos separados.

### Arquivos novos ou alterados

- Novos: `desktop/**` (main, preload, resources, scripts, tests, `electron-builder.yml`, `package.json`, `package-lock.json`), `src/lib/transfer.ts`, `scripts/export-all.ts`, `scripts/import-all.ts`, `exportar-dados.bat`, `tests/settings.test.ts`, `.github/workflows/instalador-windows.yml`, `.github/workflows/verificar-docker.yml`.
- Alterados: `next.config.mjs` (standalone opcional), `tsconfig.json`, `.gitignore`, `.dockerignore`, `package.json` (scripts `desktop:*`, `export:data`), `src/lib/settings.ts` (criptografia opcional do `ia.json`), `src/lib/books.ts` (correção: `workerSrc` do pdf.js como URL `file://`; no Windows o caminho `C:\` quebrava a indexação), `e2e/flow7-dados-config.mjs` (espera a tela carregar; era instável), `README.md` (seção "Instalar no Windows").
- Dependências novas (só em `desktop/`): `electron`, `electron-builder`, `esbuild`, `pg`, `@embedded-postgres/windows-x64` e `linux-x64`. O site não ganhou dependências.

### Comandos

```bash
npm run desktop:install
```

```bash
npm run desktop:build
```

```bash
npm run desktop:dev
```

```bash
npm run desktop:test
```

No Linux, o PostgreSQL não roda como root: rodar os testes como usuário comum, com `xvfb-run -a`. O Playwright usado nos testes desktop é o global (`NODE_PATH=$(npm root -g)`).

### Resultados dos testes (10/12/2026)

| Verificação | Resultado | Ambiente |
|---|---|---|
| `npm test` | 27/27 | Linux (container) e Windows (GitHub) |
| `npx tsc --noEmit` | sem erros | Linux e Windows |
| `npm run build` (normal, sem standalone) | ok | Linux |
| `npm run e2e` (site) | 72/72 | Linux |
| Testes desktop (modo desenvolvimento, com site inteiro + importação) | 69/69 | Linux, Xvfb |
| Testes desktop (empacotado) | 54/54 | Windows Server do GitHub (`windows-latest`) |
| Instalar / abrir / ficha / PDF / desinstalar / reinstalar | 22/22 | Windows do GitHub, modo silencioso |
| Versão Docker + exportação de dados | ok | Linux do GitHub (workflow "Verificar Docker") |

Medições no Windows do GitHub (execução `48629743163`, commit `875550b`):
- Instalador: **146,0 MB**. Instalado: **455,6 MB** (3.941 arquivos). Banco vazio: 47,9 MB.
- Primeira abertura: 5,7 a 9,6 s (cria o banco). Reaberturas: 1,8 a 1,9 s.
- Memória em repouso (soma do app, servidor, worker e banco, "working set"): ~711 MB. Esse número soma memória compartilhada e por isso exagera; no Linux, medido sem dupla contagem (PSS), deu ~351 MB.

### Limitações conhecidas

- Instalador sem assinatura (aviso do SmartScreen).
- A tela do instalador NSIS não foi vista por uma pessoa; foi testada em modo silencioso (`/S`) no Windows do GitHub.
- Não foi testado num Windows "limpo" de usuário comum (o do GitHub já tem muita coisa instalada). As DLLs do Visual C++ vão junto para reduzir esse risco.
- Não foi verificado se aparece alguma janela preta de console piscando (os processos usam `windowsHide`).
- OCR não incluso.
- Desktop e Docker não sincronizam.
- Local: Docker Hub devolveu erro 429 (limite de downloads) neste ambiente; a versão Docker foi validada pelo workflow "Verificar Docker".

### Próximos passos sugeridos

1. Dono instala no PC dele e confirma (abrir, criar ficha, enviar livro, fechar e abrir de novo).
2. Dono decide se mescla a branch na `main` e se quer uma Release (ou tag `v1.0.0`).
3. Opcional: certificado de assinatura de código (pago).
4. Opcional: instalador do Tesseract junto, para OCR de PDFs escaneados.

## Cuidados

- Falar com o dono em português simples, com passo a passo e comandos prontos para copiar.
- Nunca pedir a chave de IA pelo chat. Ela vai na tela Configurações ou no `.env`.
- Nunca enviar ao Git: `.env`, `storage/`, `e2e/out/`, `dados-exportados/`, `desktop/dist/`, `desktop/build/`.
- Nunca rodar `prisma migrate reset` nem apagar a pasta do banco do desktop para "consertar" algo: são os dados do dono.
- O repositório usa sha256: clonar do GitHub, nunca reaproveitar um clone sha1.
- Nunca pôr identificadores de modelo de IA em mensagens de commit ou comentários de código. A lista de modelos da tela Configurações é configuração e pode ficar.
