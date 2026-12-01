# Verde Vida — Sistema de Gerenciamento de Clínica Veterinária (SAEP)

Estrutura completa de entrega contendo **Frontend (React + TypeScript + Vite + Tailwind CSS)**, **Backend (Python + Django + Django REST Framework)** e **Script PostgreSQL (`../saep_db.sql`)**.

---

## 1. Estrutura da Entrega

```text
NOME_COMPLETO_DO_ALUNO/
├── sistema/
│   ├── frontend/          # Aplicação React + TypeScript + Vite + Tailwind CSS
│   ├── backend/           # API REST em Django + DRF + AES-256-GCM
│   ├── requirements.txt   # Dependências Python/Django
│   ├── .env.example       # Variáveis de ambiente (Django, PostgreSQL, AES-256-GCM)
│   └── README.md          # Este guia técnico
└── saep_db.sql            # Script PostgreSQL completo (DDL + >= 3 registros por tabela)
```

---

## 2. Como Executar o Banco de Dados PostgreSQL (`saep_db.sql`)

1. Crie um banco de dados PostgreSQL limpo (localmente ou no **Supabase**):
   ```bash
   createdb saep_clinica_vet
   ```
2. Execute o script completo de criação e população inicial:
   ```bash
   psql -d saep_clinica_vet -f ../saep_db.sql
   ```
   *(No Supabase, basta colar o conteúdo de `saep_db.sql` no **SQL Editor** e clicar em **Run**.)*

---

## 3. Como Executar o Backend (Django + DRF)

1. Crie e ative um ambiente virtual Python (`3.11+`):
   ```bash
   cd backend
   python3 -m venv .venv
   source .venv/bin/activate
   ```
2. Instale as dependências:
   ```bash
   pip install -r ../requirements.txt
   ```
3. Configure as variáveis de ambiente:
   ```bash
   cp ../.env.example ../.env
   ```
   Preencha `DATABASE_URL` (se usar PostgreSQL/Supabase) e `CPF_ENCRYPTION_KEY`:
   ```bash
   python3 -c "import secrets; print(secrets.token_hex(32))"
   ```
4. Aplique as migrations e popule dados iniciais (caso utilize um banco vazio via ORM):
   ```bash
   python manage.py migrate
   python manage.py seed_clinica
   ```
5. Inicie a API Django na porta `8000`:
   ```bash
   python manage.py runserver 8000
   ```

---

## 4. Como Executar o Frontend (React + Vite)

1. Em outro terminal, acesse `sistema/frontend`:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
2. Acesse `http://localhost:3000`. As chamadas `/api/*` são redirecionadas automaticamente ao backend Django (`http://127.0.0.1:8000`).

---

## 5. Funcionalidades Implementadas & Segurança LGPD

- **Autenticação com expiração**: Tela inicial com ativação segura no primeiro acesso, login por e-mail/usuário, hash de senha no servidor, expiração configurável (`SESSION_TTL_MINUTES`) e encerramento de sessão (`POST /api/auth/logout`).
- **Painel Administrativo**: Saudação ao usuário autenticado, resumo de tutores/pets/consultas, próximas consultas, atividades recentes e atalhos rápidos.
- **Tutores**: Cadastro, pesquisa, edição, validação de dígitos do CPF e criptografia **AES-256-GCM** no backend (`clinica/crypto.py`) com exibição mascarada por padrão.
- **Pets**: Cadastro, pesquisa e edição com **regra obrigatória de vínculo a um tutor**.
- **Agendamentos**: Cadastro, filtros por mês/data/status, listagem organizada cronologicamente por **mês**, validação contra conflitos de horário e atualização de data/horário.
