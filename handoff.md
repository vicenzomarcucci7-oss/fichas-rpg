# Handoff — Fichas RPG

Atualizado em 10/12/2026. Repositório: `vicenzomarcucci7-oss/fichas-rpg`, branch `main`.

## Objetivo

App em português para montar fichas de **D&D 5e** e **Ordem Paranormal**: com cálculos automáticos, PDF exportado no modelo da mesa, livros enviados pelo usuário e IA opcional.

O dono do projeto não programa. Ele usa Windows 11 e roda o app pelo Docker (`iniciar.bat`).

Pedido mais recente do dono, ainda em andamento:

1. ~~Commit com as cores novas (preto e vermelho).~~ Feito.
2. ~~Aba de rolar dados na criação da ficha.~~ Feita.
3. ~~Tela para cadastrar a chave de IA.~~ Feita.
4. **Versão instalável para Windows, leve, como um "software"**, mantendo o site para quem não tem PC. **Ainda não começou.**

## Estado atual

- Tudo enviado ao GitHub até o commit `abcff74`.
- Testes:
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

## O que fazer em seguida: versão instalável (desktop)

Plano combinado (ainda não iniciado):

1. **Electron** numa pasta `desktop/`, abrindo o app numa janela própria, sem navegador nem Docker.
2. **Next com `output: "standalone"`**, ligado só por variável de ambiente, para não quebrar o `next start` do Docker.
3. **Banco embutido:** pacote npm `embedded-postgres`, com os dados em `app.getPath("userData")`.
   - Aplicar as migrações do Prisma direto pelo SQL.
   - Rodar o seed na primeira abertura.
4. **Worker** (indexação de livros) empacotado com esbuild e iniciado junto.
5. `LOCAL_SETTINGS=1` no desktop, para a tela Configurações funcionar.
6. **OCR** (tesseract/poppler) fica opcional no Windows e fora do pacote, para ser leve. O PDF com texto continua funcionando.
7. **Instalador `.exe`:** gerado por um workflow do GitHub Actions em `windows-latest` com electron-builder (NSIS).
   - Daqui não dá para acompanhar o workflow: o token do `gh` está inválido. O dono vai precisar baixar o instalador na aba Actions/Releases.
8. **Testar no Linux** com Playwright `_electron` antes de enviar.
9. **README:** seção "Instalar no Windows", sem jargão.
10. **Avisar o dono do tamanho real:** cerca de 150–200 MB, bem mais leve que o Docker.

Também em aberto: o dono ainda vai decidir sobre hospedagem (Cloudflare Tunnel/Tailscale ou um servidor alugado) para quem não tem PC.

## Cuidados

- Falar com o dono em português simples, com passo a passo e comandos prontos para copiar.
- Nunca pedir a chave de IA pelo chat. Ela vai na tela Configurações ou no `.env`.
- Nunca enviar ao Git: `.env`, `storage/`, `e2e/out/`.
- O repositório usa sha256: clonar do GitHub, nunca reaproveitar um clone sha1.
- Nunca pôr identificadores de modelo de IA em mensagens de commit ou comentários de código. A lista de modelos da tela Configurações é configuração e pode ficar.
