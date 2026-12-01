import { Router } from 'express';
import { db, formatDecryptedCpfDisplay, logActivity } from './db';
import {
  authenticateUserCredentials,
  claimInitialAdminPassword,
  createSessionForUser,
  isInitialSetupRequired,
  requireAuth,
  type AuthenticatedRequest,
} from './auth';
import {
  decryptCpf,
  encryptCpf,
  hashCpfForIndex,
  hashPassword,
  isEncryptionKeyConfigured,
} from './crypto';
import {
  cleanDigits,
  formatPhone,
  hasAppointmentConflict,
  maskCpf,
  validateCpf,
  validateEmail,
} from '../src/utils/clinicRules';
import type { AppointmentStatus, AppointmentType } from '../src/types/clinic';

export const apiRouter = Router();

const VALID_STATUSES: AppointmentStatus[] = ['Agendada', 'Confirmada', 'Concluída', 'Cancelada'];
const VALID_TYPES: AppointmentType[] = [
  'Consulta Clínica',
  'Vacinação',
  'Retorno',
  'Exame Laboratorial',
  'Cirurgia / Procedimento',
];

// ==========================================================
// AUTENTICAÇÃO E SESSÃO (PÚBLICO + PROTEGIDO)
// ==========================================================

apiRouter.get('/auth/status', (_req, res) => {
  const needsInitialSetup = isInitialSetupRequired();
  const unclaimedStaff = needsInitialSetup
    ? (db.prepare('SELECT id, nome, email, cargo FROM usuarios ORDER BY id ASC').all() as Array<{
        id: number;
        nome: string;
        email: string;
        cargo: string;
      }>)
    : [];

  res.json({
    needsInitialSetup,
    unclaimedStaff,
    encryptionKeyConfigured: isEncryptionKeyConfigured(),
  });
});

apiRouter.post('/auth/setup', (req, res) => {
  const { email, password, nome } = req.body ?? {};
  const result = claimInitialAdminPassword({
    email: String(email ?? ''),
    password: String(password ?? ''),
    nome: nome ? String(nome) : undefined,
  });

  if (result.conflict) {
    res.status(409).json({ error: result.error });
    return;
  }
  if (!result.user) {
    res.status(400).json({ error: result.error });
    return;
  }

  const session = createSessionForUser(result.user.id);
  logActivity(result.user.nome, 'Ativou credencial', 'Usuário', 'Primeiro acesso configurado com hash seguro');
  res.status(201).json({
    token: session.token,
    user: result.user,
    expiresAt: session.expiresAt,
    ttlMinutes: session.ttlMinutes,
  });
});

apiRouter.post('/auth/login', (req, res) => {
  const { identifier, password } = req.body ?? {};
  const authResult = authenticateUserCredentials(String(identifier ?? ''), String(password ?? ''));

  if (!authResult.user) {
    res.status(401).json({ error: authResult.error });
    return;
  }

  const session = createSessionForUser(authResult.user.id);
  res.json({
    token: session.token,
    user: authResult.user,
    expiresAt: session.expiresAt,
    ttlMinutes: session.ttlMinutes,
  });
});

apiRouter.post('/auth/forgot-password', (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  if (!validateEmail(email)) {
    res.status(400).json({ error: 'Informe um endereço de e-mail válido.' });
    return;
  }

  // Always return neutral response to prevent account enumeration
  const hasMailProvider = Boolean(process.env.RESEND_API_KEY?.trim());
  res.json({
    message: hasMailProvider
      ? 'Se o e-mail estiver cadastrado, enviaremos as instruções de redefinição em instantes.'
      : 'Solicitação registrada. Em ambiente local sem serviço SMTP/Resend configurado (RESEND_API_KEY), a redefinição deve ser feita pelo administrador ou seguindo o guia em Documentação.',
    mailConfigured: hasMailProvider,
  });
});

apiRouter.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user });
});

apiRouter.post('/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.sessionTokenHash) {
    db.prepare('DELETE FROM sessoes WHERE token_hash = ?').run(req.sessionTokenHash);
  }
  res.json({ message: 'Sessão encerrada com segurança.' });
});

// ==========================================================
// CADASTRO DE NOVO USUÁRIO DA EQUIPE (PROTEGIDO)
// ==========================================================

apiRouter.post('/usuarios', requireAuth, (req: AuthenticatedRequest, res) => {
  const nome = String(req.body?.nome ?? '').trim();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const cargo = String(req.body?.cargo ?? 'Veterinário(a)').trim();
  const password = String(req.body?.password ?? '');

  if (nome.length < 3) {
    res.status(400).json({ error: 'O nome do profissional deve ter ao menos 3 caracteres.' });
    return;
  }
  if (!validateEmail(email)) {
    res.status(400).json({ error: 'Informe um e-mail válido.' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: 'A senha deve conter no mínimo 6 caracteres.' });
    return;
  }

  const existing = db.prepare('SELECT id FROM usuarios WHERE LOWER(email) = ?').get(email);
  if (existing) {
    res.status(409).json({ error: 'Já existe um usuário cadastrado com este e-mail.' });
    return;
  }

  const result = db
    .prepare('INSERT INTO usuarios (nome, email, cargo, senha_hash) VALUES (?, ?, ?, ?)')
    .run(nome, email, cargo, hashPassword(password));

  const created = db
    .prepare('SELECT id, nome, email, cargo, data_criacao FROM usuarios WHERE id = ?')
    .get(Number(result.lastInsertRowid));

  logActivity(req.user!.nome, 'Cadastrou usuário', 'Usuário', nome);
  res.status(201).json({ usuario: created });
});

// ==========================================================
// DASHBOARD (PROTEGIDO)
// ==========================================================

apiRouter.get('/dashboard', requireAuth, (_req, res) => {
  const totalTutores = (db.prepare('SELECT COUNT(*) as total FROM tutores').get() as { total: number }).total;
  const totalPets = (db.prepare('SELECT COUNT(*) as total FROM pets').get() as { total: number }).total;
  const consultasAgendadas = (
    db
      .prepare("SELECT COUNT(*) as total FROM agendamentos WHERE status IN ('Agendada', 'Confirmada')")
      .get() as { total: number }
  ).total;

  const currentMonthPrefix = new Date().toISOString().slice(0, 7);
  const consultasMesAtual = (
    db
      .prepare('SELECT COUNT(*) as total FROM agendamentos WHERE data_consulta LIKE ?')
      .get(`${currentMonthPrefix}%`) as { total: number }
  ).total;

  const proximasConsultas = db
    .prepare(
      `SELECT
        a.id, a.tutor_id, a.pet_id, a.data_consulta, a.horario,
        a.tipo_atendimento, a.observacoes, a.status,
        t.nome AS tutor_nome, t.telefone AS tutor_telefone,
        p.nome AS pet_nome, p.especie AS pet_especie, p.raca AS pet_raca
      FROM agendamentos a
      JOIN tutores t ON t.id = a.tutor_id
      JOIN pets p ON p.id = a.pet_id
      WHERE a.status IN ('Agendada', 'Confirmada')
      ORDER BY a.data_consulta ASC, a.horario ASC
      LIMIT 6`
    )
    .all();

  const atividadesRecentes = db
    .prepare(
      'SELECT id, usuario_nome, acao, entidade, detalhe, criado_em FROM atividades ORDER BY id DESC LIMIT 8'
    )
    .all();

  res.json({
    stats: {
      totalTutores,
      totalPets,
      consultasAgendadas,
      consultasMesAtual,
    },
    proximasConsultas,
    atividadesRecentes,
  });
});

// ==========================================================
// GERENCIAMENTO DE TUTORES + CRIPTOGRAFIA AES-256-GCM (PROTEGIDO)
// ==========================================================

apiRouter.get('/tutores', requireAuth, (req, res) => {
  const q = String(req.query.q ?? '').trim();
  const like = `%${q}%`;

  const rows = q
    ? db
        .prepare(
          `SELECT
            t.id, t.nome, t.cpf_mascarado, t.telefone, t.email, t.endereco, t.data_cadastro,
            COUNT(p.id) as pets_count
          FROM tutores t
          LEFT JOIN pets p ON p.tutor_id = t.id
          WHERE t.nome LIKE ? OR t.email LIKE ? OR t.telefone LIKE ? OR t.endereco LIKE ?
          GROUP BY t.id
          ORDER BY t.nome ASC`
        )
        .all(like, like, like, like)
    : db
        .prepare(
          `SELECT
            t.id, t.nome, t.cpf_mascarado, t.telefone, t.email, t.endereco, t.data_cadastro,
            COUNT(p.id) as pets_count
          FROM tutores t
          LEFT JOIN pets p ON p.tutor_id = t.id
          GROUP BY t.id
          ORDER BY t.id DESC`
        )
        .all();

  res.json({ tutores: rows });
});

apiRouter.get('/tutores/:id/cpf', requireAuth, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'ID de tutor inválido.' });
    return;
  }

  const row = db
    .prepare('SELECT id, nome, cpf_criptografado FROM tutores WHERE id = ?')
    .get(id) as { id: number; nome: string; cpf_criptografado: string } | undefined;

  if (!row) {
    res.status(404).json({ error: 'Tutor não encontrado.' });
    return;
  }

  try {
    const plainDigits = decryptCpf(row.cpf_criptografado);
    res.json({ cpf: formatDecryptedCpfDisplay(plainDigits) });
  } catch {
    res.status(422).json({
      error:
        'Não foi possível descriptografar este CPF com a chave atual. Defina uma CPF_ENCRYPTION_KEY fixa em suas variáveis de ambiente.',
    });
  }
});

apiRouter.post('/tutores', requireAuth, (req: AuthenticatedRequest, res) => {
  const nome = String(req.body?.nome ?? '').trim();
  const cpfRaw = String(req.body?.cpf ?? '');
  const telefone = formatPhone(String(req.body?.telefone ?? ''));
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const endereco = String(req.body?.endereco ?? '').trim();

  if (nome.length < 3) {
    res.status(400).json({ error: 'O nome completo do tutor é obrigatório (mínimo 3 caracteres).' });
    return;
  }
  if (!validateCpf(cpfRaw)) {
    res.status(400).json({ error: 'CPF inválido. Verifique os 11 dígitos informados.' });
    return;
  }
  if (cleanDigits(telefone).length < 10) {
    res.status(400).json({ error: 'Informe um telefone válido com DDD.' });
    return;
  }
  if (!validateEmail(email)) {
    res.status(400).json({ error: 'Informe um e-mail válido para contato.' });
    return;
  }
  if (endereco.length < 5) {
    res.status(400).json({ error: 'O endereço completo do tutor é obrigatório.' });
    return;
  }

  const cpfDigits = cleanDigits(cpfRaw);
  const cpfHash = hashCpfForIndex(cpfDigits);
  const duplicate = db.prepare('SELECT id FROM tutores WHERE cpf_hash = ?').get(cpfHash);
  if (duplicate) {
    res.status(409).json({ error: 'Já existe um tutor cadastrado com este CPF.' });
    return;
  }

  const result = db
    .prepare(
      `INSERT INTO tutores (nome, cpf_criptografado, cpf_hash, cpf_mascarado, telefone, email, endereco)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(nome, encryptCpf(cpfDigits), cpfHash, maskCpf(cpfDigits), telefone, email, endereco);

  const created = db
    .prepare(
      'SELECT id, nome, cpf_mascarado, telefone, email, endereco, data_cadastro, 0 as pets_count FROM tutores WHERE id = ?'
    )
    .get(Number(result.lastInsertRowid));

  logActivity(req.user!.nome, 'Cadastrou tutor', 'Tutor', nome);
  res.status(201).json({ tutor: created });
});

apiRouter.put('/tutores/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'ID de tutor inválido.' });
    return;
  }

  const existing = db.prepare('SELECT * FROM tutores WHERE id = ?').get(id) as
    | { id: number; cpf_criptografado: string; cpf_hash: string; cpf_mascarado: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Tutor não encontrado.' });
    return;
  }

  const nome = String(req.body?.nome ?? '').trim();
  const cpfRaw = req.body?.cpf !== undefined ? String(req.body.cpf).trim() : '';
  const telefone = formatPhone(String(req.body?.telefone ?? ''));
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const endereco = String(req.body?.endereco ?? '').trim();

  if (nome.length < 3) {
    res.status(400).json({ error: 'O nome completo do tutor é obrigatório.' });
    return;
  }
  if (cleanDigits(telefone).length < 10) {
    res.status(400).json({ error: 'Informe um telefone válido com DDD.' });
    return;
  }
  if (!validateEmail(email)) {
    res.status(400).json({ error: 'Informe um e-mail válido.' });
    return;
  }
  if (endereco.length < 5) {
    res.status(400).json({ error: 'O endereço completo é obrigatório.' });
    return;
  }

  let cpfEncrypted = existing.cpf_criptografado;
  let cpfHash = existing.cpf_hash;
  let cpfMascarado = existing.cpf_mascarado;

  if (cpfRaw.length > 0) {
    if (!validateCpf(cpfRaw)) {
      res.status(400).json({ error: 'O novo CPF informado é inválido.' });
      return;
    }
    const digits = cleanDigits(cpfRaw);
    const nextHash = hashCpfForIndex(digits);
    const conflict = db
      .prepare('SELECT id FROM tutores WHERE cpf_hash = ? AND id != ?')
      .get(nextHash, id);
    if (conflict) {
      res.status(409).json({ error: 'Este CPF já pertence a outro tutor cadastrado.' });
      return;
    }
    cpfEncrypted = encryptCpf(digits);
    cpfHash = nextHash;
    cpfMascarado = maskCpf(digits);
  }

  db.prepare(
    `UPDATE tutores
     SET nome = ?, cpf_criptografado = ?, cpf_hash = ?, cpf_mascarado = ?, telefone = ?, email = ?, endereco = ?
     WHERE id = ?`
  ).run(nome, cpfEncrypted, cpfHash, cpfMascarado, telefone, email, endereco, id);

  const updated = db
    .prepare(
      `SELECT t.id, t.nome, t.cpf_mascarado, t.telefone, t.email, t.endereco, t.data_cadastro, COUNT(p.id) as pets_count
       FROM tutores t LEFT JOIN pets p ON p.tutor_id = t.id
       WHERE t.id = ? GROUP BY t.id`
    )
    .get(id);

  logActivity(req.user!.nome, 'Atualizou tutor', 'Tutor', nome);
  res.json({ tutor: updated });
});

apiRouter.delete('/tutores/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT id, nome FROM tutores WHERE id = ?').get(id) as
    | { id: number; nome: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Tutor não encontrado.' });
    return;
  }

  db.prepare('DELETE FROM tutores WHERE id = ?').run(id);
  logActivity(req.user!.nome, 'Removeu tutor', 'Tutor', existing.nome);
  res.json({ message: 'Tutor e vínculos removidos com sucesso.' });
});

// ==========================================================
// GERENCIAMENTO DE PETS (PROTEGIDO)
// ==========================================================

apiRouter.get('/pets', requireAuth, (req, res) => {
  const q = String(req.query.q ?? '').trim();
  const tutorId = req.query.tutorId ? Number(req.query.tutorId) : null;
  const like = `%${q}%`;

  let sql = `
    SELECT
      p.id, p.tutor_id, p.nome, p.especie, p.raca, p.sexo, p.data_nascimento, p.peso, p.observacoes,
      t.nome AS tutor_nome, t.telefone AS tutor_telefone
    FROM pets p
    JOIN tutores t ON t.id = p.tutor_id
    WHERE 1=1
  `;
  const params: Array<string | number> = [];

  if (tutorId && Number.isInteger(tutorId)) {
    sql += ' AND p.tutor_id = ?';
    params.push(tutorId);
  }
  if (q) {
    sql += ' AND (p.nome LIKE ? OR p.especie LIKE ? OR p.raca LIKE ? OR t.nome LIKE ?)';
    params.push(like, like, like, like);
  }

  sql += ' ORDER BY p.id DESC';
  const rows = db.prepare(sql).all(...params);
  res.json({ pets: rows });
});

apiRouter.post('/pets', requireAuth, (req: AuthenticatedRequest, res) => {
  const tutorId = Number(req.body?.tutor_id);
  const nome = String(req.body?.nome ?? '').trim();
  const especie = String(req.body?.especie ?? '').trim();
  const raca = String(req.body?.raca ?? '').trim();
  const sexo = String(req.body?.sexo ?? '').trim();
  const dataNascimento = String(req.body?.data_nascimento ?? '').trim();
  const peso = Number(req.body?.peso);
  const observacoes = String(req.body?.observacoes ?? '').trim();

  if (!Number.isInteger(tutorId) || tutorId <= 0) {
    res.status(400).json({ error: 'Regra obrigatória: selecione um tutor responsável cadastrado.' });
    return;
  }

  const tutor = db.prepare('SELECT id, nome FROM tutores WHERE id = ?').get(tutorId) as
    | { id: number; nome: string }
    | undefined;
  if (!tutor) {
    res.status(404).json({ error: 'O tutor selecionado não foi encontrado no sistema.' });
    return;
  }

  if (nome.length < 2) {
    res.status(400).json({ error: 'O nome do pet é obrigatório.' });
    return;
  }
  if (!especie || !raca) {
    res.status(400).json({ error: 'Informe a espécie e a raça do animal.' });
    return;
  }
  if (sexo !== 'Macho' && sexo !== 'Fêmea') {
    res.status(400).json({ error: 'Selecione o sexo do animal (Macho ou Fêmea).' });
    return;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dataNascimento)) {
    res.status(400).json({ error: 'Informe uma data de nascimento válida (AAAA-MM-DD).' });
    return;
  }
  if (!Number.isFinite(peso) || peso <= 0 || peso > 250) {
    res.status(400).json({ error: 'Informe um peso válido em kg (maior que 0).' });
    return;
  }

  const result = db
    .prepare(
      `INSERT INTO pets (tutor_id, nome, especie, raca, sexo, data_nascimento, peso, observacoes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(tutorId, nome, especie, raca, sexo, dataNascimento, peso, observacoes);

  const created = db
    .prepare(
      `SELECT p.*, t.nome AS tutor_nome, t.telefone AS tutor_telefone
       FROM pets p JOIN tutores t ON t.id = p.tutor_id
       WHERE p.id = ?`
    )
    .get(Number(result.lastInsertRowid));

  logActivity(req.user!.nome, 'Cadastrou pet', 'Pet', `${nome} (${especie}) — Tutor: ${tutor.nome}`);
  res.status(201).json({ pet: created });
});

apiRouter.put('/pets/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT id FROM pets WHERE id = ?').get(id);
  if (!existing) {
    res.status(404).json({ error: 'Pet não encontrado.' });
    return;
  }

  const tutorId = Number(req.body?.tutor_id);
  const nome = String(req.body?.nome ?? '').trim();
  const especie = String(req.body?.especie ?? '').trim();
  const raca = String(req.body?.raca ?? '').trim();
  const sexo = String(req.body?.sexo ?? '').trim();
  const dataNascimento = String(req.body?.data_nascimento ?? '').trim();
  const peso = Number(req.body?.peso);
  const observacoes = String(req.body?.observacoes ?? '').trim();

  if (!Number.isInteger(tutorId) || tutorId <= 0) {
    res.status(400).json({ error: 'Todo pet deve permanecer vinculado a um tutor responsável.' });
    return;
  }
  const tutor = db.prepare('SELECT id, nome FROM tutores WHERE id = ?').get(tutorId) as
    | { id: number; nome: string }
    | undefined;
  if (!tutor) {
    res.status(404).json({ error: 'Tutor responsável não encontrado.' });
    return;
  }
  if (nome.length < 2 || !especie || !raca) {
    res.status(400).json({ error: 'Nome, espécie e raça são obrigatórios.' });
    return;
  }
  if (sexo !== 'Macho' && sexo !== 'Fêmea') {
    res.status(400).json({ error: 'Sexo inválido.' });
    return;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dataNascimento) || !Number.isFinite(peso) || peso <= 0) {
    res.status(400).json({ error: 'Data de nascimento e peso válidos são obrigatórios.' });
    return;
  }

  db.prepare(
    `UPDATE pets
     SET tutor_id = ?, nome = ?, especie = ?, raca = ?, sexo = ?, data_nascimento = ?, peso = ?, observacoes = ?
     WHERE id = ?`
  ).run(tutorId, nome, especie, raca, sexo, dataNascimento, peso, observacoes, id);

  const updated = db
    .prepare(
      `SELECT p.*, t.nome AS tutor_nome, t.telefone AS tutor_telefone
       FROM pets p JOIN tutores t ON t.id = p.tutor_id
       WHERE p.id = ?`
    )
    .get(id);

  logActivity(req.user!.nome, 'Atualizou pet', 'Pet', `${nome} (${especie})`);
  res.json({ pet: updated });
});

apiRouter.delete('/pets/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT id, nome FROM pets WHERE id = ?').get(id) as
    | { id: number; nome: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Pet não encontrado.' });
    return;
  }
  db.prepare('DELETE FROM pets WHERE id = ?').run(id);
  logActivity(req.user!.nome, 'Removeu pet', 'Pet', existing.nome);
  res.json({ message: 'Pet removido com sucesso.' });
});

// ==========================================================
// GERENCIAMENTO DE AGENDAMENTOS (PROTEGIDO)
// ==========================================================

apiRouter.get('/agendamentos', requireAuth, (req, res) => {
  const month = String(req.query.month ?? '').trim(); // YYYY-MM
  const date = String(req.query.date ?? '').trim(); // YYYY-MM-DD
  const status = String(req.query.status ?? '').trim();

  let sql = `
    SELECT
      a.id, a.tutor_id, a.pet_id, a.data_consulta, a.horario,
      a.tipo_atendimento, a.observacoes, a.status,
      t.nome AS tutor_nome, t.telefone AS tutor_telefone,
      p.nome AS pet_nome, p.especie AS pet_especie, p.raca AS pet_raca
    FROM agendamentos a
    JOIN tutores t ON t.id = a.tutor_id
    JOIN pets p ON p.id = a.pet_id
    WHERE 1=1
  `;
  const params: string[] = [];

  if (/^\d{4}-\d{2}$/.test(month)) {
    sql += ' AND a.data_consulta LIKE ?';
    params.push(`${month}%`);
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    sql += ' AND a.data_consulta = ?';
    params.push(date);
  }
  if (status && VALID_STATUSES.includes(status as AppointmentStatus)) {
    sql += ' AND a.status = ?';
    params.push(status);
  }

  sql += ' ORDER BY a.data_consulta ASC, a.horario ASC';
  const rows = db.prepare(sql).all(...params);
  res.json({ agendamentos: rows });
});

apiRouter.post('/agendamentos', requireAuth, (req: AuthenticatedRequest, res) => {
  const tutorId = Number(req.body?.tutor_id);
  const petId = Number(req.body?.pet_id);
  const dataConsulta = String(req.body?.data_consulta ?? '').trim();
  const horario = String(req.body?.horario ?? '').trim();
  const tipoAtendimento = String(req.body?.tipo_atendimento ?? 'Consulta Clínica').trim() as AppointmentType;
  const observacoes = String(req.body?.observacoes ?? '').trim();
  const status = String(req.body?.status ?? 'Agendada').trim() as AppointmentStatus;

  if (!Number.isInteger(tutorId) || !Number.isInteger(petId)) {
    res.status(400).json({ error: 'Selecione o tutor responsável e o pet para agendar.' });
    return;
  }

  const petRow = db
    .prepare('SELECT id, nome, tutor_id FROM pets WHERE id = ?')
    .get(petId) as { id: number; nome: string; tutor_id: number } | undefined;

  if (!petRow) {
    res.status(404).json({ error: 'Pet não encontrado.' });
    return;
  }
  if (petRow.tutor_id !== tutorId) {
    res.status(400).json({ error: 'O pet selecionado não pertence ao tutor informado.' });
    return;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(dataConsulta)) {
    res.status(400).json({ error: 'Informe uma data de consulta válida.' });
    return;
  }
  if (!/^\d{2}:\d{2}$/.test(horario)) {
    res.status(400).json({ error: 'Informe um horário válido (HH:MM).' });
    return;
  }
  if (!VALID_TYPES.includes(tipoAtendimento)) {
    res.status(400).json({ error: 'Tipo de atendimento inválido.' });
    return;
  }
  if (!VALID_STATUSES.includes(status)) {
    res.status(400).json({ error: 'Status de agendamento inválido.' });
    return;
  }

  const sameDay = db
    .prepare('SELECT id, data_consulta, horario, status FROM agendamentos WHERE data_consulta = ?')
    .all(dataConsulta) as Array<{ id: number; data_consulta: string; horario: string; status: string }>;

  if (hasAppointmentConflict(sameDay, { data_consulta: dataConsulta, horario, status })) {
    res.status(409).json({
      error: `Conflito de agenda: já existe uma consulta ativa para ${dataConsulta} às ${horario}. Escolha outro horário.`,
    });
    return;
  }

  const result = db
    .prepare(
      `INSERT INTO agendamentos (tutor_id, pet_id, data_consulta, horario, tipo_atendimento, observacoes, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(tutorId, petId, dataConsulta, horario, tipoAtendimento, observacoes, status);

  const created = db
    .prepare(
      `SELECT
        a.id, a.tutor_id, a.pet_id, a.data_consulta, a.horario,
        a.tipo_atendimento, a.observacoes, a.status,
        t.nome AS tutor_nome, t.telefone AS tutor_telefone,
        p.nome AS pet_nome, p.especie AS pet_especie, p.raca AS pet_raca
      FROM agendamentos a
      JOIN tutores t ON t.id = a.tutor_id
      JOIN pets p ON p.id = a.pet_id
      WHERE a.id = ?`
    )
    .get(Number(result.lastInsertRowid));

  logActivity(
    req.user!.nome,
    'Agendou consulta',
    'Agendamento',
    `${petRow.nome} em ${dataConsulta} às ${horario}`
  );
  res.status(201).json({ agendamento: created });
});

apiRouter.put('/agendamentos/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db
    .prepare('SELECT * FROM agendamentos WHERE id = ?')
    .get(id) as
    | {
        id: number;
        tutor_id: number;
        pet_id: number;
        data_consulta: string;
        horario: string;
        tipo_atendimento: string;
        observacoes: string;
        status: string;
      }
    | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Agendamento não encontrado.' });
    return;
  }

  const tutorId = req.body?.tutor_id !== undefined ? Number(req.body.tutor_id) : existing.tutor_id;
  const petId = req.body?.pet_id !== undefined ? Number(req.body.pet_id) : existing.pet_id;
  const dataConsulta = String(req.body?.data_consulta ?? existing.data_consulta).trim();
  const horario = String(req.body?.horario ?? existing.horario).trim();
  const tipoAtendimento = String(
    req.body?.tipo_atendimento ?? existing.tipo_atendimento
  ).trim() as AppointmentType;
  const observacoes = String(req.body?.observacoes ?? existing.observacoes).trim();
  const status = String(req.body?.status ?? existing.status).trim() as AppointmentStatus;

  const petRow = db
    .prepare('SELECT id, nome, tutor_id FROM pets WHERE id = ?')
    .get(petId) as { id: number; nome: string; tutor_id: number } | undefined;

  if (!petRow || petRow.tutor_id !== tutorId) {
    res.status(400).json({ error: 'Vínculo inválido entre tutor e pet.' });
    return;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dataConsulta) || !/^\d{2}:\d{2}$/.test(horario)) {
    res.status(400).json({ error: 'Data ou horário inválidos.' });
    return;
  }
  if (!VALID_TYPES.includes(tipoAtendimento) || !VALID_STATUSES.includes(status)) {
    res.status(400).json({ error: 'Tipo de atendimento ou status inválido.' });
    return;
  }

  const sameDay = db
    .prepare('SELECT id, data_consulta, horario, status FROM agendamentos WHERE data_consulta = ?')
    .all(dataConsulta) as Array<{ id: number; data_consulta: string; horario: string; status: string }>;

  if (hasAppointmentConflict(sameDay, { id, data_consulta: dataConsulta, horario, status })) {
    res.status(409).json({
      error: `Conflito de agenda: o horário ${horario} em ${dataConsulta} já está ocupado.`,
    });
    return;
  }

  db.prepare(
    `UPDATE agendamentos
     SET tutor_id = ?, pet_id = ?, data_consulta = ?, horario = ?, tipo_atendimento = ?, observacoes = ?, status = ?
     WHERE id = ?`
  ).run(tutorId, petId, dataConsulta, horario, tipoAtendimento, observacoes, status, id);

  const updated = db
    .prepare(
      `SELECT
        a.id, a.tutor_id, a.pet_id, a.data_consulta, a.horario,
        a.tipo_atendimento, a.observacoes, a.status,
        t.nome AS tutor_nome, t.telefone AS tutor_telefone,
        p.nome AS pet_nome, p.especie AS pet_especie, p.raca AS pet_raca
      FROM agendamentos a
      JOIN tutores t ON t.id = a.tutor_id
      JOIN pets p ON p.id = a.pet_id
      WHERE a.id = ?`
    )
    .get(id);

  logActivity(
    req.user!.nome,
    'Atualizou agendamento',
    'Agendamento',
    `${petRow.nome} — ${dataConsulta} às ${horario} (${status})`
  );
  res.json({ agendamento: updated });
});

apiRouter.delete('/agendamentos/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT id, data_consulta, horario FROM agendamentos WHERE id = ?').get(id) as
    | { id: number; data_consulta: string; horario: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Agendamento não encontrado.' });
    return;
  }
  db.prepare('DELETE FROM agendamentos WHERE id = ?').run(id);
  logActivity(
    req.user!.nome,
    'Excluiu agendamento',
    'Agendamento',
    `Consulta de ${existing.data_consulta} às ${existing.horario}`
  );
  res.json({ message: 'Agendamento excluído com sucesso.' });
});
