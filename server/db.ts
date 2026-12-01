import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { formatCpf, maskCpf } from '../src/utils/clinicRules';
import {
  encryptCpf,
  getEncryptionKeyFingerprint,
  hashCpfForIndex,
  isEncryptionKeyConfigured,
} from './crypto';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'verdevida.db');
export const db = new Database(dbPath);

db.pragma('foreign_keys = ON');
db.pragma('journal_mode = WAL');

export function initializeDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS meta_config (
      chave TEXT PRIMARY KEY,
      valor TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS usuarios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      cargo TEXT NOT NULL DEFAULT 'Médica Veterinária',
      senha_hash TEXT NOT NULL,
      data_criacao TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessoes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      usuario_id INTEGER NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      criado_em TEXT NOT NULL DEFAULT (datetime('now')),
      expira_em TEXT NOT NULL,
      FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS tutores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT NOT NULL,
      cpf_criptografado TEXT NOT NULL,
      cpf_hash TEXT NOT NULL UNIQUE,
      cpf_mascarado TEXT NOT NULL,
      telefone TEXT NOT NULL,
      email TEXT NOT NULL,
      endereco TEXT NOT NULL,
      data_cadastro TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS pets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tutor_id INTEGER NOT NULL,
      nome TEXT NOT NULL,
      especie TEXT NOT NULL,
      raca TEXT NOT NULL,
      sexo TEXT NOT NULL CHECK (sexo IN ('Macho', 'Fêmea')),
      data_nascimento TEXT NOT NULL,
      peso REAL NOT NULL,
      observacoes TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (tutor_id) REFERENCES tutores(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS agendamentos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tutor_id INTEGER NOT NULL,
      pet_id INTEGER NOT NULL,
      data_consulta TEXT NOT NULL,
      horario TEXT NOT NULL,
      tipo_atendimento TEXT NOT NULL,
      observacoes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL CHECK (status IN ('Agendada', 'Confirmada', 'Concluída', 'Cancelada')),
      FOREIGN KEY (tutor_id) REFERENCES tutores(id) ON DELETE CASCADE,
      FOREIGN KEY (pet_id) REFERENCES pets(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS atividades (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      usuario_nome TEXT NOT NULL,
      acao TEXT NOT NULL,
      entidade TEXT NOT NULL,
      detalhe TEXT NOT NULL,
      criado_em TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  seedInitialData();
}

const SEED_TUTORES = [
  {
    nome: 'Mariana Almeida Costa',
    cpf: '52998224725',
    telefone: '(11) 98432-1904',
    email: 'mariana.costa@exemplo.com.br',
    endereco: 'Rua das Acácias, 412 — Jardim Paulista, São Paulo/SP',
    data_cadastro: '2026-09-14 10:15:00',
  },
  {
    nome: 'Lucas Henrique Ferreira',
    cpf: '11144477735',
    telefone: '(11) 97210-4488',
    email: 'lucas.ferreira@exemplo.com.br',
    endereco: 'Alameda Campinas, 890, Apto 54 — Bela Vista, São Paulo/SP',
    data_cadastro: '2026-10-02 15:40:00',
  },
  {
    nome: 'Beatriz Nogueira Vasconcelos',
    cpf: '39053344705',
    telefone: '(11) 99105-7731',
    email: 'beatriz.vasconcelos@exemplo.com.br',
    endereco: 'Av. Higienópolis, 275 — Higienópolis, São Paulo/SP',
    data_cadastro: '2026-10-28 09:20:00',
  },
  {
    nome: 'Eduardo Pinheiro Lima',
    cpf: '84216593089',
    telefone: '(11) 96388-5012',
    email: 'eduardo.lima@exemplo.com.br',
    endereco: 'Rua Mourato Coelho, 1180 — Pinheiros, São Paulo/SP',
    data_cadastro: '2026-11-11 11:05:00',
  },
];

function seedInitialData(): void {
  const userCount = (db.prepare('SELECT COUNT(*) as total FROM usuarios').get() as { total: number }).total;
  if (userCount === 0) {
    const insertUser = db.prepare(`
      INSERT INTO usuarios (nome, email, cargo, senha_hash, data_criacao)
      VALUES (?, ?, ?, ?, ?)
    `);
    insertUser.run(
      'Dra. Camila Mendes',
      'camila@verdevida.vet.br',
      'Médica Veterinária Responsável',
      'UNCLAIMED',
      '2026-09-01 08:00:00'
    );
    insertUser.run(
      'Dr. Rafael Tavares',
      'rafael@verdevida.vet.br',
      'Veterinário Clínico',
      'UNCLAIMED',
      '2026-09-01 08:15:00'
    );
    insertUser.run(
      'Juliana Rocha',
      'juliana@verdevida.vet.br',
      'Coordenação e Atendimento',
      'UNCLAIMED',
      '2026-09-05 09:00:00'
    );
  }

  const tutorCount = (db.prepare('SELECT COUNT(*) as total FROM tutores').get() as { total: number }).total;
  if (tutorCount === 0) {
    const insertTutor = db.prepare(`
      INSERT INTO tutores (nome, cpf_criptografado, cpf_hash, cpf_mascarado, telefone, email, endereco, data_cadastro)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const tutorIds: number[] = [];
    for (const t of SEED_TUTORES) {
      const res = insertTutor.run(
        t.nome,
        encryptCpf(t.cpf),
        hashCpfForIndex(t.cpf),
        maskCpf(t.cpf),
        t.telefone,
        t.email,
        t.endereco,
        t.data_cadastro
      );
      tutorIds.push(Number(res.lastInsertRowid));
    }

    const insertPet = db.prepare(`
      INSERT INTO pets (tutor_id, nome, especie, raca, sexo, data_nascimento, peso, observacoes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const p1 = Number(
      insertPet.run(
        tutorIds[0],
        'Bento',
        'Cão',
        'Golden Retriever',
        'Macho',
        '2022-04-12',
        31.4,
        'Vacinação anual em dia. Sensibilidade leve a frango.'
      ).lastInsertRowid
    );
    const p2 = Number(
      insertPet.run(
        tutorIds[0],
        'Amora',
        'Gato',
        'Siamês (SRD)',
        'Fêmea',
        '2024-02-20',
        4.1,
        'Gosta de ambiente silencioso durante a ausculta.'
      ).lastInsertRowid
    );
    const p3 = Number(
      insertPet.run(
        tutorIds[1],
        'Thor',
        'Cão',
        'Dachshund',
        'Macho',
        '2021-08-03',
        8.6,
        'Acompanhamento preventivo de coluna lombar.'
      ).lastInsertRowid
    );
    const p4 = Number(
      insertPet.run(
        tutorIds[2],
        'Mel',
        'Gato',
        'Persa',
        'Fêmea',
        '2020-11-18',
        3.8,
        'Controle renal semestral com exames de rotina.'
      ).lastInsertRowid
    );
    const p5 = Number(
      insertPet.run(
        tutorIds[3],
        'Pipoca',
        'Cão',
        'Beagle',
        'Fêmea',
        '2023-07-25',
        11.2,
        'Alta energia; protocolo de vermifugação trimestral.'
      ).lastInsertRowid
    );

    const insertAgendamento = db.prepare(`
      INSERT INTO agendamentos (tutor_id, pet_id, data_consulta, horario, tipo_atendimento, observacoes, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    insertAgendamento.run(
      tutorIds[0],
      p1,
      '2026-11-24',
      '10:00',
      'Consulta Clínica',
      'Avaliação dermatológica preventiva e pesagem.',
      'Concluída'
    );
    insertAgendamento.run(
      tutorIds[0],
      p2,
      '2026-12-03',
      '09:30',
      'Vacinação',
      'Reforço anual quádrupla felina.',
      'Confirmada'
    );
    insertAgendamento.run(
      tutorIds[1],
      p3,
      '2026-12-08',
      '14:30',
      'Consulta Clínica',
      'Revisão ortopédica de rotina e orientações nutricionais.',
      'Agendada'
    );
    insertAgendamento.run(
      tutorIds[2],
      p4,
      '2026-12-18',
      '11:00',
      'Exame Laboratorial',
      'Coleta de perfil bioquímico renal em jejum de 8h.',
      'Confirmada'
    );
    insertAgendamento.run(
      tutorIds[3],
      p5,
      '2027-01-12',
      '15:00',
      'Retorno',
      'Reavaliação pós-ajuste alimentar.',
      'Agendada'
    );

    const insertAtividade = db.prepare(`
      INSERT INTO atividades (usuario_nome, acao, entidade, detalhe, criado_em)
      VALUES (?, ?, ?, ?, ?)
    `);
    insertAtividade.run(
      'Dra. Camila Mendes',
      'Concluiu consulta',
      'Agendamento',
      'Atendimento de Bento (tutora Mariana Almeida Costa)',
      '2026-11-24 10:45:00'
    );
    insertAtividade.run(
      'Juliana Rocha',
      'Confirmou horário',
      'Agendamento',
      'Vacinação de Amora agendada para 03/12/2026 às 09:30',
      '2026-11-29 16:20:00'
    );
    insertAtividade.run(
      'Dr. Rafael Tavares',
      'Atualizou prontuário',
      'Pet',
      'Registro clínico preventivo de Mel (Persa)',
      '2026-11-30 14:10:00'
    );
  } else if (!isEncryptionKeyConfigured()) {
    // When running in dev preview without a persistent CPF_ENCRYPTION_KEY env var,
    // refresh the demo seed CPFs if the ephemeral process key changed across a restart
    const currentFp = getEncryptionKeyFingerprint();
    const storedFpRow = db
      .prepare('SELECT valor FROM meta_config WHERE chave = ?')
      .get('ephemeral_key_fp') as { valor: string } | undefined;

    if (storedFpRow?.valor !== currentFp) {
      const updateSeedCpf = db.prepare(
        'UPDATE tutores SET cpf_criptografado = ?, cpf_mascarado = ? WHERE cpf_hash = ?'
      );
      for (const t of SEED_TUTORES) {
        updateSeedCpf.run(encryptCpf(t.cpf), maskCpf(t.cpf), hashCpfForIndex(t.cpf));
      }
    }
  }

  db.prepare(
    'INSERT INTO meta_config (chave, valor) VALUES (?, ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor'
  ).run('ephemeral_key_fp', getEncryptionKeyFingerprint());
}

export function logActivity(usuarioNome: string, acao: string, entidade: string, detalhe: string): void {
  db.prepare(
    'INSERT INTO atividades (usuario_nome, acao, entidade, detalhe) VALUES (?, ?, ?, ?)'
  ).run(usuarioNome, acao, entidade, detalhe);
}

export function formatDecryptedCpfDisplay(digits: string): string {
  return formatCpf(digits);
}
