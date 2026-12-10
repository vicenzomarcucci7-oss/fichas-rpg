# Fichas RPG

Aplicação web em português do Brasil para montar, gerar, editar, salvar e imprimir fichas de **Dungeons & Dragons** (personagem, monstro/chefe) e **Ordem Paranormal RPG** (agente, ameaça).

Stack: Next.js 15 + React 19 + TypeScript, Tailwind CSS 4, PostgreSQL 16, Prisma 6, Zod 4, pdf-lib (preenchimento e exportação de PDF), pdf.js (extração de texto), Tesseract (OCR opcional) e o SDK da Anthropic (IA opcional).

## Instalar no Windows

O Fichas RPG também existe como **programa para Windows 11**: instala com um arquivo `.exe`, abre numa janela própria e funciona **sem Docker, sem navegador e sem instalar mais nada** (o banco de dados já vem dentro). As fichas ficam guardadas no seu computador.

### 1. Baixar o instalador

1. Entre no GitHub com a sua conta e abra a aba **Actions** deste repositório.
2. Clique em **Instalador Windows** (lista da esquerda) e depois na execução mais recente que tenha o sinal verde ✅.
   - Se não houver nenhuma, clique em **Run workflow** → **Run workflow** e espere uns 20 minutos até ficar verde.
3. Role a página até **Artifacts** e clique em **Fichas-RPG-instalador-windows**. Vem um arquivo `.zip`.
4. Abra a pasta Downloads, clique com o botão direito no `.zip` → **Extrair tudo** → **Extrair**.
5. Dentro dela está o instalador: **Fichas-RPG-Setup-1.0.0.exe** (o número muda a cada versão). O arquivo `.sha256` ao lado serve só para conferência técnica; pode ignorar.
6. Tamanho: o instalador tem cerca de **146 MB**; depois de instalado, o programa ocupa cerca de **460 MB** (mais as suas fichas e livros).

### 2. Instalar

1. Dê dois cliques em **Fichas-RPG-Setup-1.0.0.exe**.
2. O Windows provavelmente vai mostrar **"O Windows protegeu o computador"**. Isso acontece porque o programa ainda não tem assinatura digital (um certificado pago), não porque tenha vírus. Clique em **Mais informações** → **Executar assim mesmo**. Só faça isso com o arquivo baixado da aba Actions deste repositório.
3. Siga as telas (não precisa de senha de administrador). No fim, deixe marcada a opção de abrir o Fichas RPG e clique em **Concluir**.
4. Pronto: aparecem os atalhos **Fichas RPG** na área de trabalho e no menu Iniciar.

### 3. Usar

- **Abrir:** dois cliques no atalho **Fichas RPG**. Na primeira vez leva alguns segundos preparando seus arquivos. Se você clicar no atalho com o programa já aberto, ele só traz a janela para a frente.
- **Primeira ficha:** crie sua conta na tela de entrada (nome, e-mail e uma senha; tudo fica só no seu computador) e clique em **Criar ficha**. Existe também a conta de demonstração `demo@fichas.local` / `demo-fichas-123`.
- **Fichas existentes:** menu **Minhas fichas**.
- **Livros:** menu **Livros e modelos** → envie o PDF. Livros com texto selecionável funcionam direto. Páginas que são só imagem (livro escaneado) precisam de OCR, que não vem no instalador para ele ficar leve: essas páginas aparecem marcadas como "OCR indisponível" e o resto do livro funciona normalmente. (Quem quiser OCR pode instalar o Tesseract em `C:\Program Files\Tesseract-OCR` e o Poppler no PATH; o programa usa sozinho.)
- **IA (opcional):** menu **Configurações** → cole a sua chave da Anthropic → **Salvar chave** → **Testar a chave**. A chave fica guardada criptografada no seu computador. **Sem chave, tudo funciona**: só os botões de IA avisam que ela está indisponível.
- **Internet:** só a IA precisa de internet. Fichas, cálculos, dados, PDF e livros funcionam offline.
- **Letra maior ou menor:** menu **Exibir** → **Aumentar letra** / **Diminuir letra**.

### 4. Onde ficam seus dados e como fazer backup

Tudo fica na pasta **`%APPDATA%\Fichas RPG`** (menu **Arquivo** → **Abrir pasta dos meus dados** abre ela para você):

| Pasta | O que tem |
|---|---|
| `banco` | Fichas, contas, livros indexados |
| `arquivos` | PDFs de livros e modelos enviados, configuração da IA |
| `copias-de-seguranca` | Cópia automática do banco feita antes de cada atualização (as 3 mais recentes) |
| `registros` | Registros técnicos, para relatar problemas |
| `config` | Configuração interna do programa (não mexa nem compartilhe) |

**Backup:** feche o Fichas RPG, copie a pasta `Fichas RPG` inteira para um pendrive ou nuvem. Para restaurar, com o programa fechado, coloque a pasta de volta no mesmo lugar.

### 5. Trazer as fichas que estão no Docker

A versão do Windows começa **vazia**: ela não enxerga sozinha o que está no Docker (são bancos separados, não sincronizam). Para levar tudo uma vez:

1. Baixe a versão mais nova deste repositório (botão **Code** → **Download ZIP**) e extraia por cima da sua pasta atual (a do `iniciar.bat`).
2. Abra o Docker Desktop e dê dois cliques em **exportar-dados.bat**. Ele cria a pasta **dados-exportados** ao lado, com fichas, livros, modelos e contas. **Nada é apagado no Docker** e a chave de IA não é copiada.
3. Abra o Fichas RPG do Windows **antes de criar qualquer ficha nele**, vá em **Arquivo** → **Trazer dados da versão Docker...** e escolha a pasta **dados-exportados**.
4. Entre com o **mesmo e-mail e senha** que você usava no Docker. Cadastre a chave de IA de novo em **Configurações**, se usar.

A importação só é aceita com o programa ainda vazio (sem fichas, livros ou modelos), para nunca misturar nem apagar nada. Se já tiver criado algo de teste, exporte essas fichas pelo botão de exportar JSON da ficha, desinstale, apague a pasta `%APPDATA%\Fichas RPG` e instale de novo.

### 6. Atualizar e desinstalar

- **Atualizar:** baixe o instalador novo (passo 1) e instale por cima. Suas fichas continuam; antes de mudar a estrutura do banco o programa guarda uma cópia em `copias-de-seguranca`. Não há atualização automática pela internet.
- **Desinstalar:** Configurações do Windows → **Aplicativos** → **Aplicativos instalados** → **Fichas RPG** → **Desinstalar**. Suas fichas, livros e configurações **não são apagados** (ficam em `%APPDATA%\Fichas RPG`, prontos se você instalar de novo). Para apagar tudo de vez, apague essa pasta depois de desinstalar.

### 7. Se algo der errado

- Se aparecer a tela **"Não foi possível abrir o Fichas RPG"**, clique em **Tentar novamente**. Seus dados não são apagados.
- Se continuar, clique em **Abrir registros** (ou menu **Ajuda** → **Abrir registros**) e envie o arquivo **aplicativo.log** (e, se existir, **banco.log** e **servidor.log**) para quem dá suporte, junto com o que você estava fazendo. Esses arquivos não contêm sua chave de IA nem senhas.
- Se o computador desligar de repente, basta abrir o programa de novo: ele confere o banco sozinho.

## Usar pelo Docker (Windows, sem programar)

Você só precisa instalar um programa, o Docker Desktop. Ele já traz o banco de dados, o OCR e tudo o mais.

1. Baixe e instale o **Docker Desktop**: https://www.docker.com/products/docker-desktop/ (botão “Download for Windows”). Aceite as opções padrão. Se ele pedir para reiniciar o computador ou instalar o “WSL”, aceite.
2. Abra o Docker Desktop e espere ele mostrar que está rodando (“Engine running”). Pode pular o login.
3. Nesta página do GitHub, clique no botão verde **Code** e depois em **Download ZIP**. Extraia o ZIP numa pasta (botão direito → “Extrair tudo”).
4. Dentro da pasta extraída, dê dois cliques em **iniciar.bat**. Se o Windows avisar que “protegeu o computador”, clique em “Mais informações” → “Executar assim mesmo”.
5. Na primeira vez demora alguns minutos (ele baixa e monta tudo). Quando terminar, o site abre sozinho no navegador em http://localhost:3000.
6. Crie sua conta na tela de entrada, ou use a conta de demonstração: `demo@fichas.local` / `demo-fichas-123`.

Para desligar, dê dois cliques em **parar.bat**. Para usar de novo, abra o Docker Desktop e clique em **iniciar.bat**. Suas fichas e livros ficam guardados entre um uso e outro.

Para ligar a IA (opcional): com o site aberto, clique em **Configurações** no menu de cima, cole sua chave da Anthropic, clique em **Salvar chave** e depois em **Testar a chave**. A tela explica como conseguir uma chave.

O restante deste README é para quem quer rodar sem Docker ou mexer no código (inclusive o aplicativo do Windows: veja **Aplicativo desktop (desenvolvimento)**).

## Requisitos

- Node.js 20 ou superior (testado com 22)
- PostgreSQL 14 ou superior (testado com 16)
- Opcional, para OCR de páginas só-imagem: `tesseract-ocr` (com o idioma `por`) e `poppler-utils` (`pdftoppm`)

No Debian/Ubuntu:

```bash
sudo apt-get install -y postgresql tesseract-ocr tesseract-ocr-por poppler-utils
```

## Instalação

1. Instale as dependências:

```bash
npm install
```

2. Crie o arquivo de configuração e edite os valores (no mínimo `DATABASE_URL` e `SESSION_SECRET`):

```bash
cp .env.example .env
```

Para gerar um `SESSION_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

3. Crie o banco e o usuário (exemplo com os valores do `.env.example`):

```bash
sudo -u postgres psql -c "CREATE USER fichas WITH PASSWORD 'fichas' CREATEDB;" -c "CREATE DATABASE fichas OWNER fichas;"
```

4. Aplique as migrações:

```bash
npm run db:migrate
```

5. (Opcional) Gere os PDFs de demonstração e o usuário de demonstração:

```bash
npm run demo:assets
```

```bash
npm run db:seed
```

## Execução

Produção (site + processador de livros em segundo plano):

```bash
npm run build
```

```bash
npm run start:all
```

Desenvolvimento:

```bash
npm run dev:all
```

Abra http://localhost:3000. O processador (`npm run worker`) precisa estar rodando para indexar livros; os comandos `*:all` já iniciam os dois.

## Como usar

### Cadastrar um livro

1. Entre em **Livros e modelos → Biblioteca de livros**.
2. Escolha o PDF, informe título, sistema, versão das regras, edição, idioma e categoria (básico, suplemento ou regras da casa) e marque a declaração de autorização.
3. A indexação ocorre em segundo plano com barra de progresso. O texto é extraído uma única vez; o OCR roda só em páginas sem texto. Páginas que falharem aparecem com o motivo (ex.: “Página ilegível”). Reenviar um arquivo idêntico reaproveita o índice.
4. Os arquivos ficam em `STORAGE_DIR`, fora da pasta pública, e só o dono consegue abri-los, inclusive por URL direta.

### Mapear uma ficha (modelo em branco)

1. Em **Livros e modelos → Modelos de ficha**, envie o PDF da ficha em branco e escolha o tipo (personagem, monstro, agente ou ameaça). Se não souber a versão, deixe “Não confirmada” e confirme depois.
2. **PDF preenchível**: os campos AcroForm são detectados e mapeados automaticamente pelo nome (português ou inglês). Ajuste cada campo na lista.
3. **PDF estático**: selecione o campo da ficha e arraste um retângulo sobre a página (ou digite X, Y, largura, altura e fonte, em pontos a partir do canto superior esquerdo).
4. Clique em **Validar: exportar ficha de amostra**. A amostra tem nome, atributos, perícias, PV e textos longos com acentos; o resultado mostra o que passou e abre o PDF para conferência. Campos sem mapeamento e textos que não couberem vão para uma página complementar, sem perda.
5. Em **Conjuntos padrão por mesa**, escolha o modelo de cada tipo de ficha e os livros habilitados. Fichas novas carregam esse conjunto automaticamente; cada ficha pode mudar livros e modelo só para si, na etapa **Fontes e modelo**. A ficha registra quais revisões de modelo e livros usou.

### Rolar dados

Na ficha, o botão **Rolar dados** (ou a etapa de mesmo nome) abre um painel para rolar sem sair da construção:

- dados livres (d4 a d100, com quantidade e modificador) e expressões como `2d6+3` ou `1d8+1d6`;
- D&D: d20 normal, com vantagem ou desvantagem; gerar os 6 atributos (4d6, descarta o menor) e aplicar na ficha; rolar a vida dos níveis acima do 1º e aplicar na ficha;
- Ordem Paranormal: teste por atributo (um d20 por ponto, fica o maior; com atributo 0, 2d20 e fica o menor).

As rolagens usam o gerador aleatório seguro do navegador. O app nunca rola de novo por conta própria: só o que você aplicar fica salvo.

### Configurar a IA

A IA é opcional. Sem ela o construtor manual funciona por completo, e o botão de IA avisa que ela está indisponível.

- IA real no seu PC: menu **Configurações** → cole a chave, escolha o modelo, **Salvar chave** e **Testar a chave**. A chave fica em `STORAGE_DIR/.config/ia.json` (só leitura do dono do arquivo), nunca volta para o navegador (a tela mostra só os 4 últimos caracteres) e pode ser removida pela mesma tela. Essa tela só aceita a chave quando o servidor roda com `LOCAL_SETTINGS="1"` (já ligado no Docker do **iniciar.bat**); num servidor na internet deixe `"0"` e use o `.env`.
- IA real pelo `.env`: defina `ANTHROPIC_API_KEY` (modelo em `AI_MODEL`, padrão `claude-opus-5-5`). A chave salva pela tela Configurações tem prioridade sobre a do `.env`.
- Demonstração sem chave: `AI_PROVIDER="demo"` devolve respostas **SIMULADAS** e marcadas como tal (útil para testes).
- Desligar: `AI_PROVIDER="off"`.
- `AI_DAILY_LIMIT` limita as chamadas por usuário em 24 h. Respostas iguais para a mesma entrada ficam em cache por 7 dias.

A IA só é chamada quando você clica. Ela recebe apenas os trechos relevantes dos livros habilitados, nunca o livro inteiro. Toda resposta é validada com Zod e as regras são verificadas no servidor. Os cálculos, a validação, a busca, o PDF e o salvamento são sempre feitos por código. Campos marcados com o cadeado (“Confirmar”) nunca são alterados pela IA. Se o serviço falhar, o pedido e a ficha são preservados.

## Aplicativo desktop (desenvolvimento)

O programa do Windows fica em `desktop/` e reaproveita o site inteiro; nada do site é duplicado.

- **Electron 45** (`desktop/main`): janela, instância única, tela de carregamento/erro (`desktop/resources/splash.*`), menu em português, segurança (contextIsolation, sandbox, navegação só no endereço local).
- **Banco:** PostgreSQL 16 embutido (binários `@embedded-postgres/windows-x64`), iniciado e parado com `pg_ctl` (desligamento limpo), escutando só em `127.0.0.1` numa porta livre. Migrações do Prisma aplicadas pelos arquivos SQL (`desktop/main/migrate.js`), registradas em `_prisma_migrations`.
- **Servidor:** Next.js `output: "standalone"` (só com `NEXT_OUTPUT_STANDALONE=1`, em `.next-desktop`), rodando com o Node do próprio Electron. Worker, seed e importador empacotados com esbuild.
- **Dados:** `app.getPath("userData")` (`%APPDATA%\Fichas RPG`). `LOCAL_SETTINGS=1` e a chave de IA cifrada com uma chave protegida pelo cofre do Windows (`safeStorage`).

```bash
npm run desktop:install
```

```bash
npm run desktop:dev
```

```bash
npm run desktop:test
```

```bash
npm run desktop:dist
```

- `desktop:install` instala Electron e electron-builder (pasta `desktop/`, com `package-lock.json` próprio).
- `desktop:dev` monta o servidor (`desktop/build/server`) e abre o aplicativo.
- `desktop:test` roda os testes do aplicativo (Playwright `_electron`, pastas temporárias). No Linux, rode como usuário comum (o PostgreSQL não roda como root). Variáveis: `DESKTOP_EXE` testa a versão empacotada; `E2E_EXPORT_DIR` testa a importação; `WEB_E2E=1` roda também os testes de interface do site contra o servidor do aplicativo.
- `desktop:dist` gera o instalador `desktop/dist/Fichas-RPG-Setup-<versão>.exe` (precisa ser no Windows) e confere o pacote com `desktop/scripts/check-package.mjs` (sem `.env`, chaves, bancos ou PDFs pessoais).
- O GitHub Actions (`.github/workflows/instalador-windows.yml`) faz tudo isso num Windows limpo, testa instalar/desinstalar/reinstalar e publica o `.exe` como artefato. Roda por **Run workflow**, por tags `v*` e por pushes em branches `claude/**` que mexam no desktop.
- A versão do instalador vem de `desktop/package.json` (`version`).
- Exportar dados de uma instalação (ex.: Docker): `npm run export:data -- <pasta>`; o aplicativo importa pelo menu Arquivo.

## Testes

Testes unitários das regras:

```bash
npm test
```

Testes pela interface (navegador real com Playwright). Exigem o servidor rodando (`npm run start:all`) e os PDFs de demonstração (`npm run demo:assets`):

```bash
npm run e2e
```

O fluxo 7 (rolar dados e tela Configurações) precisa do servidor com `LOCAL_SETTINGS=1`.

O fluxo com geração por IA precisa do servidor iniciado com `AI_PROVIDER=demo`:

```bash
npm run e2e -- 4
```

O fluxo de IA fora do ar precisa do servidor iniciado com `AI_PROVIDER=anthropic ANTHROPIC_API_KEY=x ANTHROPIC_BASE_URL=http://127.0.0.1:9`:

```bash
npm run e2e -- 6b
```

Capturas de tela, PDFs gerados e resultados ficam em `e2e/out/`.

## Cobertura dos cálculos

**D&D 5e (2014 e 2024), base SRD 5.1/5.2 (CC-BY-4.0):** modificadores, bônus de proficiência, perícias e especialização, testes de resistência; PV por classe, nível e CON (média fixa ou vida rolada, com os resultados guardados e nunca rolados de novo); CA por armadura, escudo e Defesa sem Armadura; iniciativa, deslocamento, ataques e dano de armas; recursos de classe; conjuração (CD, ataque, espaços completo, meio-conjurador e pacto, truques, magias preparadas/conhecidas em 2014). Monstros: XP por ND, orçamento de encontro 2024 e bônus de proficiência por ND.

**Ordem Paranormal (Livro de Regras):** atributos de criação e aumentos por NEX; PV, PE e Sanidade por classe e NEX; limite de PE; Defesa; perícias por classe e origem com graus Treinado, Veterano e Expert; testes de ataque; DT de rituais e círculos por NEX; trilhas.

**Sem cálculo automático (campo pendente, preenchimento manual com origem registrada):** magias preparadas em 2024; efeitos de subclasses e talentos fora da lista integrada; poderes de origem, classe e trilha de OP; variante de Determinação (só quando a mesa ativa). As estatísticas de monstros (CA, PV, ataque, dano) e de ameaças por VD são **estimativas próprias** com as premissas mostradas, não tabelas oficiais. Qualquer valor pode receber um ajuste do mestre, sempre com motivo; o valor calculado continua visível.

## Dados de demonstração

- `demo-assets/*-DEMO.pdf`: fichas e livros **fictícios** gerados por `npm run demo:assets`. Não reproduzem texto de livros comerciais. O suplemento tem de propósito uma página só-imagem (para o OCR) e uma página ilegível.
- `npm run db:seed`: cria o usuário de demonstração `demo@fichas.local` / `demo-fichas-123`.
- `AI_PROVIDER=demo`: respostas de IA **simuladas**, marcadas como “SIMULADO”.

## Estrutura

- `src/rules/`: regras e cálculos puros (os mesmos no construtor, editor, sessão e PDF)
- `src/lib/`: autenticação, armazenamento privado, PDF, livros/OCR, busca, IA
- `src/app/`: páginas e rotas de API
- `scripts/worker.ts`: fila de processamento de livros (no PostgreSQL)
- `prisma/`: esquema e migrações (inclui o índice de busca de texto completo em português)
- `e2e/`: testes de interface
