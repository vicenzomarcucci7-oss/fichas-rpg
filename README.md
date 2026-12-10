# Fichas RPG

Aplicação web em português do Brasil para montar, gerar, editar, salvar e imprimir fichas de **Dungeons & Dragons** (personagem, monstro/chefe) e **Ordem Paranormal RPG** (agente, ameaça).

Stack: Next.js 15 + React 19 + TypeScript, Tailwind CSS 4, PostgreSQL 16, Prisma 6, Zod 4, pdf-lib (preenchimento e exportação de PDF), pdf.js (extração de texto), Tesseract (OCR opcional) e o SDK da Anthropic (IA opcional).

## Jeito mais fácil (Windows, sem programar)

Você só precisa instalar um programa, o Docker Desktop. Ele já traz o banco de dados, o OCR e tudo o mais.

1. Baixe e instale o **Docker Desktop**: https://www.docker.com/products/docker-desktop/ (botão “Download for Windows”). Aceite as opções padrão. Se ele pedir para reiniciar o computador ou instalar o “WSL”, aceite.
2. Abra o Docker Desktop e espere ele mostrar que está rodando (“Engine running”). Pode pular o login.
3. Nesta página do GitHub, clique no botão verde **Code** e depois em **Download ZIP**. Extraia o ZIP numa pasta (botão direito → “Extrair tudo”).
4. Dentro da pasta extraída, dê dois cliques em **iniciar.bat**. Se o Windows avisar que “protegeu o computador”, clique em “Mais informações” → “Executar assim mesmo”.
5. Na primeira vez demora alguns minutos (ele baixa e monta tudo). Quando terminar, o site abre sozinho no navegador em http://localhost:3000.
6. Crie sua conta na tela de entrada, ou use a conta de demonstração: `demo@fichas.local` / `demo-fichas-123`.

Para desligar, dê dois cliques em **parar.bat**. Para usar de novo, abra o Docker Desktop e clique em **iniciar.bat**. Suas fichas e livros ficam guardados entre um uso e outro.

Para ligar a IA (opcional): com o site aberto, clique em **Configurações** no menu de cima, cole sua chave da Anthropic, clique em **Salvar chave** e depois em **Testar a chave**. A tela explica como conseguir uma chave.

O restante deste README é para quem quer rodar sem Docker ou mexer no código.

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
