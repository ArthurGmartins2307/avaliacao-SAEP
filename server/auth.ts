import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { db } from './db';
import {
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  verifyPassword,
} from './crypto';
import type { AuthUser } from '../src/types/clinic';

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
  sessionTokenHash?: string;
}

export function getSessionTtlMinutes(): number {
  const parsed = Number(process.env.SESSION_TTL_MINUTES || '30');
  if (!Number.isFinite(parsed) || parsed < 1) return 30;
  return Math.min(parsed, 1440);
}

export function isInitialSetupRequired(): boolean {
  if (process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0) {
    return false;
  }
  const claimedCount = (
    db
      .prepare("SELECT COUNT(*) as total FROM usuarios WHERE senha_hash != 'UNCLAIMED' AND senha_hash != ''")
      .get() as { total: number }
  ).total;
  return claimedCount === 0;
}

export function createSessionForUser(userId: number): {
  token: string;
  expiresAt: string;
  ttlMinutes: number;
} {
  const ttlMinutes = getSessionTtlMinutes();
  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);
  const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000).toISOString();

  // Remove expired sessions for hygiene
  db.prepare('DELETE FROM sessoes WHERE expira_em <= ?').run(new Date().toISOString());
  db.prepare('INSERT INTO sessoes (usuario_id, token_hash, expira_em) VALUES (?, ?, ?)').run(
    userId,
    tokenHash,
    expiresAt
  );

  return { token, expiresAt, ttlMinutes };
}

export function authenticateUserCredentials(
  identifier: string,
  password: string
): { user?: AuthUser; error?: string } {
  const cleanIdentifier = identifier.trim().toLowerCase();
  if (!cleanIdentifier || !password) {
    return { error: 'Informe seu e-mail ou nome de usuário e a senha.' };
  }

  const row = db
    .prepare(
      `SELECT id, nome, email, cargo, senha_hash, data_criacao
       FROM usuarios
       WHERE LOWER(email) = ? OR LOWER(nome) = ?
       LIMIT 1`
    )
    .get(cleanIdentifier, cleanIdentifier) as
    | (AuthUser & { senha_hash: string })
    | undefined;

  if (!row) {
    return { error: 'Credenciais inválidas. Verifique seu e-mail e senha.' };
  }

  // If ADMIN_PASSCODE env var is configured, verify against it with timingSafeEqual
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (envPasscode && envPasscode.length > 0) {
    const a = Buffer.from(password, 'utf8');
    const b = Buffer.from(envPasscode, 'utf8');
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      return {
        user: {
          id: row.id,
          nome: row.nome,
          email: row.email,
          cargo: row.cargo,
          data_criacao: row.data_criacao,
        },
      };
    }
  }

  if (row.senha_hash === 'UNCLAIMED') {
    return {
      error:
        'Acesso ainda não ativado. Utilize a aba "Primeiro Acesso" para definir sua senha inicial.',
    };
  }

  if (!verifyPassword(password, row.senha_hash)) {
    return { error: 'Credenciais inválidas. Verifique seu e-mail e senha.' };
  }

  return {
    user: {
      id: row.id,
      nome: row.nome,
      email: row.email,
      cargo: row.cargo,
      data_criacao: row.data_criacao,
    },
  };
}

export function claimInitialAdminPassword(params: {
  email: string;
  password: string;
  nome?: string;
}): { user?: AuthUser; error?: string; conflict?: boolean } {
  if (!isInitialSetupRequired()) {
    return {
      conflict: true,
      error: 'A configuração inicial de acesso já foi concluída. Utilize o login padrão.',
    };
  }

  const emailClean = params.email.trim().toLowerCase();
  if (!emailClean || !params.password || params.password.length < 6) {
    return { error: 'Informe um e-mail válido e uma senha com pelo menos 6 caracteres.' };
  }

  const existing = db
    .prepare('SELECT id, nome, email, cargo, data_criacao FROM usuarios WHERE LOWER(email) = ?')
    .get(emailClean) as AuthUser | undefined;

  const passwordHash = hashPassword(params.password);

  if (existing) {
    db.prepare('UPDATE usuarios SET senha_hash = ? WHERE id = ?').run(passwordHash, existing.id);
    return { user: existing };
  }

  const nome = params.nome?.trim() || 'Administrador da Clínica';
  const result = db
    .prepare('INSERT INTO usuarios (nome, email, cargo, senha_hash) VALUES (?, ?, ?, ?)')
    .run(nome, emailClean, 'Gestão Clínica', passwordHash);

  const created = db
    .prepare('SELECT id, nome, email, cargo, data_criacao FROM usuarios WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as AuthUser;

  return { user: created };
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Autenticação necessária para acessar este recurso.' });
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Token de sessão ausente.' });
    return;
  }

  const tokenHash = hashSessionToken(token);
  const sessionRow = db
    .prepare(
      `SELECT s.id as session_id, s.expira_em, u.id, u.nome, u.email, u.cargo, u.data_criacao
       FROM sessoes s
       JOIN usuarios u ON u.id = s.usuario_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as
    | (AuthUser & { session_id: number; expira_em: string })
    | undefined;

  if (!sessionRow) {
    res.status(401).json({ error: 'Sessão inválida ou encerrada. Faça login novamente.' });
    return;
  }

  if (new Date(sessionRow.expira_em).getTime() <= Date.now()) {
    db.prepare('DELETE FROM sessoes WHERE id = ?').run(sessionRow.session_id);
    res.status(401).json({
      code: 'SESSION_EXPIRED',
      error: 'Sua sessão expirou por segurança. Faça login novamente para continuar.',
    });
    return;
  }

  req.user = {
    id: sessionRow.id,
    nome: sessionRow.nome,
    email: sessionRow.email,
    cargo: sessionRow.cargo,
    data_criacao: sessionRow.data_criacao,
  };
  req.sessionTokenHash = tokenHash;
  next();
}
