import { useState } from 'react';
import { ArrowLeft, Database, Lock, Server } from 'lucide-react';
import { ClinicLogo } from './ClinicLogo';

interface DocsViewProps {
  isStandalone: boolean;
  onBack?: () => void;
}

type DocTab = 'der' | 'supabase' | 'api';

export function DocsView({ isStandalone, onBack }: DocsViewProps) {
  const [tab, setTab] = useState<DocTab>('der');

  const content = (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#DCE5DD]">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#496753]">
            Arquitetura, Modelagem & Infraestrutura
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1F2A22]">
            Documentação Técnica & Guia Supabase
          </h1>
          <p className="text-sm text-[#536457] max-w-2xl">
            Modelo relacional completo, regras de criptografia LGPD, contratos da API REST e passo
            a passo detalhado para conectar ao PostgreSQL via Supabase.
          </p>
        </div>

        {isStandalone && onBack && (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#1F2A22] bg-[#EDF3EE] hover:bg-[#DCE7DE] border border-[#C6D6C9] rounded-lg cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar ao Início
          </button>
        )}
      </div>

      {/* Tab Selector */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#EDF3EE] rounded-xl">
        <button
          type="button"
          onClick={() => setTab('der')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors cursor-pointer ${
            tab === 'der' ? 'bg-white text-[#1F2A22] shadow-xs' : 'text-[#536457] hover:text-[#1F2A22]'
          }`}
        >
          <Database className="w-4 h-4" />
          DER e Tabelas
        </button>
        <button
          type="button"
          onClick={() => setTab('supabase')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors cursor-pointer ${
            tab === 'supabase'
              ? 'bg-white text-[#1F2A22] shadow-xs'
              : 'text-[#536457] hover:text-[#1F2A22]'
          }`}
        >
          <Server className="w-4 h-4" />
          Guia Supabase & PostgreSQL
        </button>
        <button
          type="button"
          onClick={() => setTab('api')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors cursor-pointer ${
            tab === 'api' ? 'bg-white text-[#1F2A22] shadow-xs' : 'text-[#536457] hover:text-[#1F2A22]'
          }`}
        >
          <Lock className="w-4 h-4" />
          API REST & Segurança LGPD
        </button>
      </div>

      {tab === 'der' && (
        <div className="space-y-8">
          {/* Architecture Rationale */}
          <section className="bg-white border border-[#D4E0D6] rounded-2xl p-6 sm:p-7 space-y-3">
            <h2 className="font-editorial text-2xl font-semibold text-[#1F2A22]">
              Arquitetura do Sistema e Decisão Técnica
            </h2>
            <p className="text-sm text-[#455449] leading-relaxed">
              O frontend em <strong>React + TypeScript + Tailwind CSS</strong> consome uma{' '}
              <strong>API REST isolada em Express + TypeScript</strong> (porta 3000), responsável
              por toda a validação de regras de negócio, hash de senhas com{' '}
              <code className="font-mono text-xs bg-[#EDF3EE] px-1.5 py-0.5 rounded">scrypt</code>,
              controle de expiração de sessões e criptografia{' '}
              <code className="font-mono text-xs bg-[#EDF3EE] px-1.5 py-0.5 rounded">
                AES-256-GCM
              </code>{' '}
              dos CPFs. O banco local em <strong>SQLite (better-sqlite3)</strong> mantém chaves
              estrangeiras ativas (<code className="font-mono text-xs">PRAGMA foreign_keys = ON</code>
              ), e o projeto inclui em <code className="font-mono text-xs">database/schema_postgres.sql</code>{' '}
              o script equivalente 100% compatível com PostgreSQL / Supabase.
            </p>
          </section>

          {/* Visual Entity Relationship Diagram */}
          <section className="bg-white border border-[#D4E0D6] rounded-2xl p-6 sm:p-7 space-y-5">
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-[#1F2A22]">
                Diagrama Entidade-Relacionamento (DER)
              </h2>
              <p className="text-xs text-[#536457] mt-0.5">
                Relacionamentos 1:N com integridade referencial e exclusão em cascata controlada
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {/* usuarios */}
              <div className="border border-[#D4E0D6] rounded-xl bg-[#FAFBF8] p-4 space-y-2">
                <div className="flex items-center justify-between border-b border-[#DCE5DD] pb-2">
                  <span className="font-mono text-sm font-semibold text-[#1F2A22]">usuarios</span>
                  <span className="text-[11px] text-[#496753]">Autenticação</span>
                </div>
                <ul className="font-mono text-xs space-y-1 text-[#455449]">
                  <li>
                    <strong>PK</strong> id (INTEGER)
                  </li>
                  <li>nome (TEXT)</li>
                  <li>email (TEXT UNIQUE)</li>
                  <li>cargo (TEXT)</li>
                  <li>senha_hash (TEXT scrypt)</li>
                  <li>data_criacao (TEXT)</li>
                </ul>
              </div>

              {/* sessoes */}
              <div className="border border-[#D4E0D6] rounded-xl bg-[#FAFBF8] p-4 space-y-2">
                <div className="flex items-center justify-between border-b border-[#DCE5DD] pb-2">
                  <span className="font-mono text-sm font-semibold text-[#1F2A22]">sessoes</span>
                  <span className="text-[11px] text-[#496753]">N:1 → usuarios</span>
                </div>
                <ul className="font-mono text-xs space-y-1 text-[#455449]">
                  <li>
                    <strong>PK</strong> id (INTEGER)
                  </li>
                  <li>
                    <strong>FK</strong> usuario_id → usuarios.id
                  </li>
                  <li>token_hash (TEXT UNIQUE)</li>
                  <li>criado_em (TEXT)</li>
                  <li>expira_em (TEXT)</li>
                </ul>
              </div>

              {/* tutores */}
              <div className="border border-[#D4E0D6] rounded-xl bg-[#EDF3EE] p-4 space-y-2">
                <div className="flex items-center justify-between border-b border-[#C6D6C9] pb-2">
                  <span className="font-mono text-sm font-semibold text-[#1F2A22]">tutores</span>
                  <span className="text-[11px] text-[#496753]">1:N → pets / agendamentos</span>
                </div>
                <ul className="font-mono text-xs space-y-1 text-[#3C4D40]">
                  <li>
                    <strong>PK</strong> id (INTEGER)
                  </li>
                  <li>nome (TEXT)</li>
                  <li>cpf_criptografado (AES-256-GCM)</li>
                  <li>cpf_hash (HMAC-SHA256 UNIQUE)</li>
                  <li>cpf_mascarado (TEXT)</li>
                  <li>telefone, email, endereco</li>
                  <li>data_cadastro (TEXT)</li>
                </ul>
              </div>

              {/* pets */}
              <div className="border border-[#D4E0D6] rounded-xl bg-[#FAFBF8] p-4 space-y-2">
                <div className="flex items-center justify-between border-b border-[#DCE5DD] pb-2">
                  <span className="font-mono text-sm font-semibold text-[#1F2A22]">pets</span>
                  <span className="text-[11px] text-[#496753]">N:1 → tutores</span>
                </div>
                <ul className="font-mono text-xs space-y-1 text-[#455449]">
                  <li>
                    <strong>PK</strong> id (INTEGER)
                  </li>
                  <li>
                    <strong>FK</strong> tutor_id → tutores.id
                  </li>
                  <li>nome, especie, raca</li>
                  <li>sexo (Macho | Fêmea)</li>
                  <li>data_nascimento (TEXT)</li>
                  <li>peso (REAL)</li>
                  <li>observacoes (TEXT)</li>
                </ul>
              </div>

              {/* agendamentos */}
              <div className="border border-[#E7DEC9] rounded-xl bg-[#F6F1E6] p-4 space-y-2 md:col-span-2">
                <div className="flex items-center justify-between border-b border-[#E2D6BA] pb-2">
                  <span className="font-mono text-sm font-semibold text-[#1F2A22]">agendamentos</span>
                  <span className="text-[11px] text-[#6B5A38]">
                    N:1 → tutores · N:1 → pets
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-xs text-[#4E4534]">
                  <ul className="space-y-1">
                    <li>
                      <strong>PK</strong> id (INTEGER)
                    </li>
                    <li>
                      <strong>FK</strong> tutor_id → tutores.id
                    </li>
                    <li>
                      <strong>FK</strong> pet_id → pets.id
                    </li>
                    <li>data_consulta (AAAA-MM-DD)</li>
                  </ul>
                  <ul className="space-y-1">
                    <li>horario (HH:MM)</li>
                    <li>tipo_atendimento (TEXT)</li>
                    <li>observacoes (TEXT)</li>
                    <li>status (Agendada | Confirmada | Concluída | Cancelada)</li>
                  </ul>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {tab === 'supabase' && (
        <section className="bg-white border border-[#D4E0D6] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-1">
            <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1F2A22]">
              Passo a Passo: Conectando ao PostgreSQL no Supabase
            </h2>
            <p className="text-sm text-[#536457]">
              Guia completo de infraestrutura também disponível no arquivo{' '}
              <code className="font-mono text-xs bg-[#EDF3EE] px-1.5 py-0.5 rounded">
                docs/SUPABASE_POSTGRES_GUIDE.md
              </code>
              .
            </p>
          </div>

          <ol className="space-y-4 text-sm text-[#3C4D40] list-decimal pl-5 leading-relaxed">
            <li>
              <strong>Criar conta no Supabase:</strong> Acesse{' '}
              <span className="font-mono text-xs">supabase.com</span>, clique em{' '}
              <em>Start your project</em> e autentique-se com GitHub ou e-mail.
            </li>
            <li>
              <strong>Criar um novo projeto:</strong> Escolha sua organização, defina o nome{' '}
              <code className="font-mono text-xs">verde-vida-clinica</code>, gere uma senha forte
              para o banco PostgreSQL (guarde-a em local seguro) e selecione a região{' '}
              <em>South America (São Paulo)</em>.
            </li>
            <li>
              <strong>Localizar a String de Conexão PostgreSQL:</strong> No painel do projeto, vá em{' '}
              <strong>Project Settings → Database → Connection string (URI)</strong> e copie a URL
              no formato <code className="font-mono text-xs">postgresql://postgres...</code>.
            </li>
            <li>
              <strong>Armazenar credenciais em variáveis de ambiente:</strong> Nunca coloque senhas
              no código-fonte. Preencha <code className="font-mono text-xs">DATABASE_URL</code> e{' '}
              <code className="font-mono text-xs">CPF_ENCRYPTION_KEY</code> no painel de Secrets ou
              no arquivo local <code className="font-mono text-xs">.env</code> (baseado em{' '}
              <code className="font-mono text-xs">.env.example</code>).
            </li>
            <li>
              <strong>Executar as migrations SQL:</strong> No menu <strong>SQL Editor</strong> do
              Supabase (ou via <code className="font-mono text-xs">psql "$DATABASE_URL"</code>),
              cole e execute o arquivo{' '}
              <code className="font-mono text-xs">database/schema_postgres.sql</code>, que cria as
              tabelas, chaves estrangeiras e os registros iniciais coerentes.
            </li>
            <li>
              <strong>Verificar conexão e tabelas:</strong> Acesse{' '}
              <strong>Table Editor</strong> no Supabase e confirme a presença das tabelas{' '}
              <code className="font-mono text-xs">usuarios</code>,{' '}
              <code className="font-mono text-xs">tutores</code>,{' '}
              <code className="font-mono text-xs">pets</code> e{' '}
              <code className="font-mono text-xs">agendamentos</code> com pelo menos 3 registros em
              cada uma.
            </li>
            <li>
              <strong>Serviço externo de e-mail (recuperação de senha):</strong> Para disparo real de
              e-mails de redefinição de senha, crie uma conta gratuita no{' '}
              <strong>Resend</strong> (<span className="font-mono text-xs">resend.com</span>),
              valide seu domínio e configure{' '}
              <code className="font-mono text-xs">RESEND_API_KEY</code> no ambiente do servidor.
            </li>
            <li>
              <strong>Preparação para produção:</strong> Ative SSL obrigatório na string de conexão (
              <code className="font-mono text-xs">?sslmode=require</code>), configure{' '}
              <code className="font-mono text-xs">CPF_ENCRYPTION_KEY</code> com 64 caracteres
              hexadecimais aleatórios e habilite backups automáticos no painel do Supabase.
            </li>
          </ol>
        </section>
      )}

      {tab === 'api' && (
        <section className="bg-white border border-[#D4E0D6] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-1">
            <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1F2A22]">
              Endpoints da API REST e Garantias LGPD
            </h2>
            <p className="text-sm text-[#536457]">
              Todas as rotas administrativas exigem cabeçalho{' '}
              <code className="font-mono text-xs">Authorization: Bearer &lt;token&gt;</code> válido
              e não expirado.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[#DCE5DD] text-[#536457]">
                  <th className="py-3 pr-4">Método / Rota</th>
                  <th className="py-3 pr-4">Proteção</th>
                  <th className="py-3">Responsabilidade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECF1EC] font-mono text-xs">
                <tr>
                  <td className="py-3 pr-4">POST /api/auth/login</td>
                  <td className="py-3 pr-4 font-sans">Pública</td>
                  <td className="py-3 font-sans">
                    Autentica via scrypt + timingSafeEqual e cria sessão com TTL configurável
                  </td>
                </tr>
                <tr>
                  <td className="py-3 pr-4">POST /api/auth/logout</td>
                  <td className="py-3 pr-4 font-sans">Bearer</td>
                  <td className="py-3 font-sans">Revoga o token de sessão ativo no banco de dados</td>
                </tr>
                <tr>
                  <td className="py-3 pr-4">GET /api/dashboard</td>
                  <td className="py-3 pr-4 font-sans">Bearer</td>
                  <td className="py-3 font-sans">
                    Retorna contadores reais, próximas consultas e log de atividades
                  </td>
                </tr>
                <tr>
                  <td className="py-3 pr-4">GET / POST /api/tutores</td>
                  <td className="py-3 pr-4 font-sans">Bearer</td>
                  <td className="py-3 font-sans">
                    Lista/pesquisa tutores (CPF mascarado) e cadastra com CPF cifrado em AES-256-GCM
                  </td>
                </tr>
                <tr>
                  <td className="py-3 pr-4">GET /api/tutores/:id/cpf</td>
                  <td className="py-3 pr-4 font-sans">Bearer</td>
                  <td className="py-3 font-sans">
                    Descriptografa o CPF sob demanda para exibição autorizada na interface
                  </td>
                </tr>
                <tr>
                  <td className="py-3 pr-4">GET / POST / PUT /api/pets</td>
                  <td className="py-3 pr-4 font-sans">Bearer</td>
                  <td className="py-3 font-sans">
                    Gerencia animais exigindo obrigatoriamente um tutor_id válido
                  </td>
                </tr>
                <tr>
                  <td className="py-3 pr-4">GET / POST / PUT /api/agendamentos</td>
                  <td className="py-3 pr-4 font-sans">Bearer</td>
                  <td className="py-3 font-sans">
                    Lista por filtros (mês, data, status) e impede conflitos de data/horário
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );

  if (!isStandalone) {
    return content;
  }

  return (
    <div className="min-h-screen bg-[#FAFBF8] text-[#1F2A22] flex flex-col">
      <header className="border-b border-[#DCE5DD] bg-[#FAFBF8]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-4 flex items-center justify-between">
          <ClinicLogo />
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="px-4 py-2 text-sm font-medium text-[#FAFBF8] bg-[#496753] hover:bg-[#375140] rounded-lg cursor-pointer"
            >
              Ir para o Login
            </button>
          )}
        </div>
      </header>
      <main className="flex-1 max-w-7xl w-full mx-auto px-5 sm:px-8 py-10">{content}</main>
    </div>
  );
}
