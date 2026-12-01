# Guia Completo: Supabase, PostgreSQL e Serviços Externos

Este guia detalha passo a passo como provisionar um banco **PostgreSQL no Supabase**, conectá-lo de forma segura e configurar serviços externos opcionais (como disparo de e-mails para recuperação de senha).

---

## 1. Como criar uma conta no Supabase
1. Acesse [https://supabase.com](https://supabase.com).
2. Clique em **Start your project** e faça login com sua conta GitHub ou crie uma conta com e-mail e senha.
3. Confirme seu e-mail, se solicitado, para liberar o painel de criação de organizações.

## 2. Como criar um projeto
1. No painel inicial, clique em **New Project**.
2. Selecione sua Organização.
3. Preencha:
   - **Name**: `verde-vida-clinica`
   - **Database Password**: gere uma senha forte (evite símbolos que precisem de escape manual na URL ou faça URL-encode se usar `@`, `:`, `#`) e guarde-a em seu gerenciador de senhas.
   - **Region**: escolha **South America (São Paulo)** (`sa-east-1`) para menor latência no Brasil.
4. Clique em **Create new project** e aguarde cerca de 1 a 2 minutos até o provisionamento concluir.

## 3. Como localizar as informações de conexão do PostgreSQL
1. No menu lateral do projeto Supabase, clique em **Project Settings** (ícone de engrenagem) → **Database**.
2. Na seção **Connection string**, selecione a aba **URI** (ou **Transaction pooler** para aplicações serverless/Node).
3. O formato exibido será semelhante a:
   ```text
   postgresql://postgres.[PROJECT-REF]:[YOUR-PASSWORD]@aws-0-sa-east-1.pooler.supabase.com:6543/postgres
   ```
4. Substitua `[YOUR-PASSWORD]` pela senha definida na etapa anterior.

## 4. Como configurar a conexão no backend (Express ou Django)
- **Neste projeto (Node.js / Express + TypeScript)**: a variável `DATABASE_URL` no arquivo `.env` armazena a URI do PostgreSQL, enquanto o ambiente local de desenvolvimento utiliza SQLite (`data/verdevida.db`) sem necessidade de configuração prévia.
- **Caso opte por Django + DRF**: instale `psycopg[binary]` e `dj-database-url`, e em `settings.py` configure:
  ```python
  import os, dj_database_url
  DATABASES = {
      "default": dj_database_url.config(
          default=os.environ.get("DATABASE_URL"),
          conn_max_age=600,
          ssl_require=True,
      )
  }
  ```

## 5. Como armazenar as credenciais em variáveis de ambiente
- Nunca commite arquivos `.env` nem escreva senhas ou chaves no código-fonte.
- Copie `.env.example` para `.env` localmente (ou configure no painel **Settings → Secrets** da plataforma de hospedagem):
  ```env
  DATABASE_URL="postgresql://postgres.seuprojeto:SUA_SENHA@aws-0-sa-east-1.pooler.supabase.com:6543/postgres"
  CPF_ENCRYPTION_KEY="gere-com-64-caracteres-hexadecimais"
  SESSION_TTL_MINUTES=30
  ```
- Para gerar uma chave `CPF_ENCRYPTION_KEY` criptograficamente forte de 256 bits:
  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```

## 6. Como criar e executar as migrations
- **Via painel do Supabase (SQL Editor)**:
  1. Abra **SQL Editor** no menu lateral do Supabase.
  2. Cole o conteúdo completo de `database/schema_postgres.sql`.
  3. Clique em **Run**.
- **Via terminal (`psql`)**:
  ```bash
  psql "$DATABASE_URL" -f database/schema_postgres.sql
  ```
- **No Django** (se migrar para Django):
  ```bash
  python manage.py makemigrations
  python manage.py migrate
  ```

## 7. Como verificar se o banco está conectado corretamente
Execute uma consulta simples de verificação pelo terminal ou SQL Editor:
```sql
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;
```
No projeto atual em execução, verifique o endpoint `/api/health`:
```bash
curl http://localhost:3000/api/health
```

## 8. Como visualizar as tabelas e os registros
1. No painel do Supabase, abra **Table Editor**.
2. Selecione sucessivamente `usuarios`, `tutores`, `pets` e `agendamentos`.
3. Observe que `tutores.cpf_criptografado` exibirá o envelope AES-256-GCM (`v1:...`) — nunca o CPF em texto aberto.

## 9. Como inserir dados de teste
O arquivo `database/schema_postgres.sql` já insere **3+ registros coerentes em cada tabela** respeitando chaves primárias e estrangeiras. Caso deseje inserir novos dados pelo aplicativo, cadastre sempre primeiro o **Tutor**, depois o **Pet** vinculado ao tutor, e por fim o **Agendamento**.

## 10. Como preparar o banco para produção
1. Exija conexão TLS (`?sslmode=require`) na `DATABASE_URL`.
2. Habilite backups diários no Supabase (**Database → Backups**).
3. Configure **Row Level Security (RLS)** se expor consultas diretas pelo cliente Supabase, ou mantenha todo o acesso concentrado no backend autenticado via `DATABASE_URL`.
4. Nunca altere `CPF_ENCRYPTION_KEY` em produção sem antes rodar um script de rotação de chaves para recifrar os CPFs existentes.

---

## Serviços Externos Adicionais (E-mail para Recuperação de Senha)

Para enviar e-mails reais de recuperação de senha em produção:
1. Crie uma conta em [https://resend.com](https://resend.com) (ou Postmark / Amazon SES).
2. Verifique seu domínio em **Domains** (ex.: `verdevida.vet.br`) adicionando os registros DNS SPF/DKIM.
3. Crie uma API Key em **API Keys** e adicione ao servidor como `RESEND_API_KEY` (variável privada, jamais exposta com `VITE_`).
