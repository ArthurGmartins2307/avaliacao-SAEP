# Diagrama Entidade-Relacionamento (DER) — Clínica Verde Vida

## 1. Diagrama Visual (Mermaid)

```mermaid
erDiagram
    USUARIOS ||--o{ SESSOES : "possui (1:N)"
    TUTORES ||--o{ PETS : "possui (1:N)"
    TUTORES ||--o{ AGENDAMENTOS : "responsavel por (1:N)"
    PETS ||--o{ AGENDAMENTOS : "participa de (1:N)"

    USUARIOS {
        INTEGER id PK
        TEXT nome
        TEXT email UK
        TEXT cargo
        TEXT senha_hash
        TEXT data_criacao
    }

    SESSOES {
        INTEGER id PK
        INTEGER usuario_id FK
        TEXT token_hash UK
        TEXT criado_em
        TEXT expira_em
    }

    TUTORES {
        INTEGER id PK
        TEXT nome
        TEXT cpf_criptografado
        TEXT cpf_hash UK
        TEXT cpf_mascarado
        TEXT telefone
        TEXT email
        TEXT endereco
        TEXT data_cadastro
    }

    PETS {
        INTEGER id PK
        INTEGER tutor_id FK
        TEXT nome
        TEXT especie
        TEXT raca
        TEXT sexo
        TEXT data_nascimento
        REAL peso
        TEXT observacoes
    }

    AGENDAMENTOS {
        INTEGER id PK
        INTEGER tutor_id FK
        INTEGER pet_id FK
        TEXT data_consulta
        TEXT horario
        TEXT tipo_atendimento
        TEXT observacoes
        TEXT status
    }

    ATIVIDADES {
        INTEGER id PK
        TEXT usuario_nome
        TEXT acao
        TEXT entidade
        TEXT detalhe
        TEXT criado_em
    }
```

## 2. Descrição das Tabelas e Relacionamentos

- **`usuarios` (1) → `sessoes` (N)**: Um usuário autenticado da clínica pode abrir sessões com expiração controlada (`expira_em`). A senha nunca é armazenada em texto puro (`scrypt` + salt aleatório).
- **`tutores` (1) → `pets` (N)**: Todo animal cadastrado possui vínculo obrigatório (`tutor_id NOT NULL`, chave estrangeira com `ON DELETE CASCADE`) a um tutor previamente cadastrado.
- **`tutores` (1) → `agendamentos` (N)** e **`pets` (1) → `agendamentos` (N)**: Cada consulta associa explicitamente o tutor responsável (`tutor_id`) e o pet atendido (`pet_id`). O backend também valida que `pet.tutor_id === agendamento.tutor_id` e impede choques de horário na mesma data.
- **`tutores.cpf_criptografado`**: Armazena o CPF em formato envelope `v1:<iv_base64>:<tag_base64>:<ciphertext_base64>` utilizando **AES-256-GCM** no servidor.
