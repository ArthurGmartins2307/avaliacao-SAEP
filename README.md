# Verde Vida — Sistema de Gerenciamento de Clínica Veterinária

Plataforma full-stack para gestão clínica veterinária com identidade editorial acolhedora (tons marfim, verde-sálvia, verde-menta e bege), controle de tutores com **CPF criptografado em AES-256-GCM**, prontuário de pets obrigatoriamente vinculados a tutores e agenda de consultas organizada por mês.

---

## 1. Arquitetura e Decisão Tecnológica

| Camada | Tecnologia Utilizada | Justificativa Técnica |
| :--- | :--- | :--- |
| **Frontend** | React 19 + TypeScript + Vite + Tailwind CSS v4 + Lucide Icons | Interface modular, tipagem estrita compartilhada, excelente legibilidade e responsividade desktop/tablet/mobile. |
| **Backend (API REST)** | Node.js + Express + TypeScript (`server.ts`, `server/routes.ts`) | Mantém separação estrita entre interface e regras de negócio, executa criptografia AES-256-GCM nativa (`node:crypto`), hash `scrypt` e controle de sessão no mesmo runtime do preview. |
| **Banco de Dados** | SQLite Relacional (`better-sqlite3`, FKs ativas) + Schema PostgreSQL/Supabase (`database/schema_postgres.sql`) | Execução imediata e persistente com integridade referencial ativa (`PRAGMA foreign_keys = ON`) e script pronto para migração/conexão ao PostgreSQL no Supabase. |

> **Nota sobre a escolha Node.js/Express vs. Django**: O ambiente de execução integrado deste workspace opera nativamente em Node.js + Vite na porta `3000`. Optar por Express + TypeScript preserva exatamente a separação REST entre frontend e backend, mantendo tipagem única de ponta a ponta e permitindo usar `node:crypto` para AES-256-GCM e `scrypt` sem dependências externas frágeis. O schema equivalente para PostgreSQL/Supabase está documentado em `database/schema_postgres.sql` e `docs/SUPABASE_POSTGRES_GUIDE.md`.

---

## 2. Estrutura de Pastas

```text
├── database/
│   └── schema_postgres.sql        # DDL PostgreSQL/Supabase + >= 3 registros de exemplo
├── docs/
│   ├── DER.md                     # Diagrama Entidade-Relacionamento e dicionário de dados
│   └── SUPABASE_POSTGRES_GUIDE.md # Guia passo a passo (10 etapas) de Supabase e serviços
├── server/
│   ├── auth.ts                    # Sessões com expiração, middleware Bearer e scrypt
│   ├── crypto.ts                  # Criptografia AES-256-GCM do CPF e HMAC de índice
│   ├── crypto.test.ts             # Testes unitários de criptografia e hash
│   ├── db.ts                      # Schema relacional SQLite e seed inicial coerente
│   └── routes.ts                  # Endpoints REST protegidos e validações
├── src/
│   ├── api/client.ts              # Cliente HTTP tipado com token em memória
│   ├── assets/images/             # Imagens editoriais locais da clínica
│   ├── components/
│   │   ├── AgendamentosView.tsx   # Agenda mensal, filtros e anti-conflito de horário
│   │   ├── ClinicLogo.tsx         # Logotipo vetorial Verde Vida
│   │   ├── DashboardView.tsx      # Painel inicial com contadores e atividades
│   │   ├── DocsView.tsx           # Documentação técnica interativa (DER + Supabase)
│   │   ├── LandingHome.tsx        # Tela inicial assimétrica com login integrado
│   │   ├── PetsView.tsx           # Gestão de pets com vínculo obrigatório ao tutor
│   │   ├── TutoresView.tsx        # Gestão de tutores, busca e revelação segura de CPF
│   │   └── WorkspaceLayout.tsx    # Navegação superior responsiva e contador de sessão
│   ├── types/clinic.ts            # Interfaces TypeScript compartilhadas
│   ├── utils/clinicRules.ts       # Validação de CPF (Mod-11), agrupamento mensal e conflitos
│   ├── utils/clinicRules.test.ts  # Testes unitários das regras de negócio
│   ├── App.tsx                    # Orquestração de sessão, expiração e rotas internas
│   └── index.css                  # Tokens tipográficos e paleta verde-sálvia/menta
├── server.ts                      # Servidor Express + Vite middleware (porta 3000)
├── .env.example                   # Exemplo seguro de variáveis de ambiente
└── README.md                      # Este arquivo
```

---

## 3. Segurança e LGPD

- **CPF Criptografado (AES-256-GCM)**: Todo CPF validado é cifrado no backend em `server/crypto.ts` usando IV aleatório de 96 bits e AuthTag GCM (`v1:<iv>:<tag>:<ciphertext>`). A chave reside apenas em `process.env.CPF_ENCRYPTION_KEY`. Na listagem de tutores, o CPF é exibido mascarado (`***.982.247-**`) e só é descriptografado sob demanda por usuário autenticado.
- **Senhas com Hash Seguro (`scrypt`)**: Nenhuma senha é armazenada em texto puro; cada senha recebe salt aleatório de 16 bytes e comparação em tempo constante (`crypto.timingSafeEqual`).
- **Sessão com Expiração**: Tokens portadores armazenados somente em memória React (nunca em `localStorage`) com expiração configurável via `SESSION_TTL_MINUTES` (padrão `30` minutos) validada no servidor a cada requisição.
- **Consultas Parametrizadas e Logs Limpos**: Todas as consultas SQL utilizam *prepared statements* e o registro de atividades (`atividades`) nunca grava CPFs, senhas ou dados sensíveis.

---

## 4. Instalação e Execução Local

1. **Instale as dependências**:
   ```bash
   npm install
   ```
2. **Configure as variáveis de ambiente** (opcional para preview local; obrigatório em produção):
   ```bash
   cp .env.example .env
   ```
   Preencha `CPF_ENCRYPTION_KEY` com uma chave hexadecimal de 64 caracteres:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
3. **Execute os testes unitários**:
   ```bash
   npx tsx --test src/utils/clinicRules.test.ts server/crypto.test.ts
   ```
4. **Inicie o servidor de desenvolvimento (Frontend + API na porta 3000)**:
   ```bash
   npm run dev
   ```
5. **Compile para produção**:
   ```bash
   npm run build
   ```

---

## 5. Documentação Adicional

- **DER e Dicionário de Tabelas**: [`docs/DER.md`](docs/DER.md)
- **Guia Supabase & PostgreSQL**: [`docs/SUPABASE_POSTGRES_GUIDE.md`](docs/SUPABASE_POSTGRES_GUIDE.md)
- **Script SQL PostgreSQL**: [`database/schema_postgres.sql`](database/schema_postgres.sql)
