-- ============================================================================
-- SISTEMA DE GERENCIAMENTO DE CLÍNICA VETERINÁRIA — VERDE VIDA
-- Script SQL Relacional compatível com PostgreSQL 15+ / Supabase
-- ============================================================================

CREATE TABLE IF NOT EXISTS usuarios (
  id SERIAL PRIMARY KEY,
  nome VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  cargo VARCHAR(100) NOT NULL DEFAULT 'Médica Veterinária',
  senha_hash TEXT NOT NULL,
  data_criacao TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sessoes (
  id SERIAL PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  token_hash VARCHAR(64) NOT NULL UNIQUE,
  criado_em TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  expira_em TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE IF NOT EXISTS tutores (
  id SERIAL PRIMARY KEY,
  nome VARCHAR(150) NOT NULL,
  cpf_criptografado TEXT NOT NULL, -- Envelope AES-256-GCM (v1:iv:tag:cipher)
  cpf_hash VARCHAR(64) NOT NULL UNIQUE, -- HMAC-SHA256 para unicidade sem expor CPF
  cpf_mascarado VARCHAR(18) NOT NULL, -- Ex.: ***.982.247-** (LGPD)
  telefone VARCHAR(24) NOT NULL,
  email VARCHAR(160) NOT NULL,
  endereco TEXT NOT NULL,
  data_cadastro TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pets (
  id SERIAL PRIMARY KEY,
  tutor_id INTEGER NOT NULL REFERENCES tutores(id) ON DELETE CASCADE,
  nome VARCHAR(100) NOT NULL,
  especie VARCHAR(60) NOT NULL,
  raca VARCHAR(80) NOT NULL,
  sexo VARCHAR(10) NOT NULL CHECK (sexo IN ('Macho', 'Fêmea')),
  data_nascimento DATE NOT NULL,
  peso NUMERIC(6, 2) NOT NULL CHECK (peso > 0),
  observacoes TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS agendamentos (
  id SERIAL PRIMARY KEY,
  tutor_id INTEGER NOT NULL REFERENCES tutores(id) ON DELETE CASCADE,
  pet_id INTEGER NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  data_consulta DATE NOT NULL,
  horario VARCHAR(5) NOT NULL,
  tipo_atendimento VARCHAR(80) NOT NULL,
  observacoes TEXT NOT NULL DEFAULT '',
  status VARCHAR(20) NOT NULL CHECK (status IN ('Agendada', 'Confirmada', 'Concluída', 'Cancelada'))
);

CREATE TABLE IF NOT EXISTS atividades (
  id SERIAL PRIMARY KEY,
  usuario_nome VARCHAR(120) NOT NULL,
  acao VARCHAR(80) NOT NULL,
  entidade VARCHAR(60) NOT NULL,
  detalhe TEXT NOT NULL,
  criado_em TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Índices para consultas rápidas e ordenação mensal
CREATE INDEX IF NOT EXISTS idx_pets_tutor_id ON pets(tutor_id);
CREATE INDEX IF NOT EXISTS idx_agendamentos_data ON agendamentos(data_consulta, horario);
CREATE INDEX IF NOT EXISTS idx_agendamentos_status ON agendamentos(status);

-- ============================================================================
-- REGISTROS DE EXEMPLO COERENTES (>= 3 POR TABELA)
-- Observação: Em produção, senha_hash e cpf_criptografado são gerados pela API.
-- ============================================================================

INSERT INTO usuarios (nome, email, cargo, senha_hash) VALUES
  ('Dra. Camila Mendes', 'camila@verdevida.vet.br', 'Médica Veterinária Responsável', 'UNCLAIMED'),
  ('Dr. Rafael Tavares', 'rafael@verdevida.vet.br', 'Veterinário Clínico', 'UNCLAIMED'),
  ('Juliana Rocha', 'juliana@verdevida.vet.br', 'Coordenação e Atendimento', 'UNCLAIMED')
ON CONFLICT (email) DO NOTHING;

INSERT INTO tutores (nome, cpf_criptografado, cpf_hash, cpf_mascarado, telefone, email, endereco) VALUES
  ('Mariana Almeida Costa', 'v1:exemplo_iv:exemplo_tag:exemplo_cipher_1', 'hash_exemplo_1', '***.982.247-**', '(11) 98432-1904', 'mariana.costa@exemplo.com.br', 'Rua das Acácias, 412 — Jardim Paulista, São Paulo/SP'),
  ('Lucas Henrique Ferreira', 'v1:exemplo_iv:exemplo_tag:exemplo_cipher_2', 'hash_exemplo_2', '***.444.777-**', '(11) 97210-4488', 'lucas.ferreira@exemplo.com.br', 'Alameda Campinas, 890, Apto 54 — Bela Vista, São Paulo/SP'),
  ('Beatriz Nogueira Vasconcelos', 'v1:exemplo_iv:exemplo_tag:exemplo_cipher_3', 'hash_exemplo_3', '***.533.447-**', '(11) 99105-7731', 'beatriz.vasconcelos@exemplo.com.br', 'Av. Higienópolis, 275 — Higienópolis, São Paulo/SP'),
  ('Eduardo Pinheiro Lima', 'v1:exemplo_iv:exemplo_tag:exemplo_cipher_4', 'hash_exemplo_4', '***.165.930-**', '(11) 96388-5012', 'eduardo.lima@exemplo.com.br', 'Rua Mourato Coelho, 1180 — Pinheiros, São Paulo/SP')
ON CONFLICT (cpf_hash) DO NOTHING;

INSERT INTO pets (tutor_id, nome, especie, raca, sexo, data_nascimento, peso, observacoes) VALUES
  (1, 'Bento', 'Cão', 'Golden Retriever', 'Macho', '2022-04-12', 31.40, 'Vacinação anual em dia. Sensibilidade leve a frango.'),
  (1, 'Amora', 'Gato', 'Siamês (SRD)', 'Fêmea', '2024-02-20', 4.10, 'Gosta de ambiente silencioso durante a ausculta.'),
  (2, 'Thor', 'Cão', 'Dachshund', 'Macho', '2021-08-03', 8.60, 'Acompanhamento preventivo de coluna lombar.'),
  (3, 'Mel', 'Gato', 'Persa', 'Fêmea', '2020-11-18', 3.80, 'Controle renal semestral com exames de rotina.'),
  (4, 'Pipoca', 'Cão', 'Beagle', 'Fêmea', '2023-07-25', 11.20, 'Alta energia; protocolo de vermifugação trimestral.');

INSERT INTO agendamentos (tutor_id, pet_id, data_consulta, horario, tipo_atendimento, observacoes, status) VALUES
  (1, 1, '2026-11-24', '10:00', 'Consulta Clínica', 'Avaliação dermatológica preventiva e pesagem.', 'Concluída'),
  (1, 2, '2026-12-03', '09:30', 'Vacinação', 'Reforço anual quádrupla felina.', 'Confirmada'),
  (2, 3, '2026-12-08', '14:30', 'Consulta Clínica', 'Revisão ortopédica de rotina e orientações nutricionais.', 'Agendada'),
  (3, 4, '2026-12-18', '11:00', 'Exame Laboratorial', 'Coleta de perfil bioquímico renal em jejum de 8h.', 'Confirmada'),
  (4, 5, '2027-01-12', '15:00', 'Retorno', 'Reavaliação pós-ajuste alimentar.', 'Agendada');
