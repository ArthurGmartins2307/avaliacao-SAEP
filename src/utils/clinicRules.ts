export function cleanDigits(value: string): string {
  return value.replace(/\D/g, '');
}

export function formatCpf(value: string): string {
  const digits = cleanDigits(value).slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) {
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  }
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
}

export function validateCpf(cpf: string): boolean {
  const digits = cleanDigits(cpf);
  if (digits.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(digits)) return false;

  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += Number(digits[i]) * (10 - i);
  }
  let remainder = (sum * 10) % 11;
  if (remainder === 10) remainder = 0;
  if (remainder !== Number(digits[9])) return false;

  sum = 0;
  for (let i = 0; i < 10; i++) {
    sum += Number(digits[i]) * (11 - i);
  }
  remainder = (sum * 10) % 11;
  if (remainder === 10) remainder = 0;
  return remainder === Number(digits[10]);
}

export function maskCpf(cpf: string): string {
  const digits = cleanDigits(cpf);
  if (digits.length !== 11) return '***.***.***-**';
  return `***.${digits.slice(3, 6)}.${digits.slice(6, 9)}-**`;
}

export function formatPhone(value: string): string {
  const digits = cleanDigits(value).slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
}

export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function getMonthKey(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return '0000-00';
  }
  return dateStr.slice(0, 7);
}

const MONTH_NAMES_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export function formatMonthLabelPt(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const monthName = MONTH_NAMES_PT[monthIdx] ?? match[2];
  return `${monthName} de ${year}`;
}

export interface MonthlyAppointmentGroup<T> {
  monthKey: string;
  monthLabel: string;
  items: T[];
}

export function groupAppointmentsByMonth<T extends { data_consulta: string; horario: string }>(
  appointments: T[]
): MonthlyAppointmentGroup<T>[] {
  const sorted = [...appointments].sort((a, b) => {
    const dateCompare = a.data_consulta.localeCompare(b.data_consulta);
    if (dateCompare !== 0) return dateCompare;
    return a.horario.localeCompare(b.horario);
  });

  const groupsMap = new Map<string, T[]>();
  for (const item of sorted) {
    const key = getMonthKey(item.data_consulta);
    const list = groupsMap.get(key) ?? [];
    list.push(item);
    groupsMap.set(key, list);
  }

  return Array.from(groupsMap.entries()).map(([monthKey, items]) => ({
    monthKey,
    monthLabel: formatMonthLabelPt(monthKey),
    items,
  }));
}

export function hasAppointmentConflict(
  existing: Array<{ id?: number; data_consulta: string; horario: string; status: string }>,
  candidate: { id?: number; data_consulta: string; horario: string; status: string }
): boolean {
  if (candidate.status === 'Cancelada') return false;
  return existing.some((item) => {
    if (candidate.id !== undefined && item.id === candidate.id) return false;
    if (item.status === 'Cancelada') return false;
    return item.data_consulta === candidate.data_consulta && item.horario === candidate.horario;
  });
}

export function calculatePetAgeLabel(birthDateStr: string, referenceDate = new Date()): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDateStr)) return 'Idade não informada';
  const [year, month, day] = birthDateStr.split('-').map(Number);
  const birth = new Date(year, month - 1, day);
  if (Number.isNaN(birth.getTime())) return 'Idade não informada';

  let months =
    (referenceDate.getFullYear() - birth.getFullYear()) * 12 +
    (referenceDate.getMonth() - birth.getMonth());
  if (referenceDate.getDate() < birth.getDate()) {
    months -= 1;
  }
  if (months < 0) return 'Recém-nascido';
  if (months < 12) return `${months} ${months === 1 ? 'mês' : 'meses'}`;
  const years = Math.floor(months / 12);
  const remMonths = months % 12;
  if (remMonths === 0) return `${years} ${years === 1 ? 'ano' : 'anos'}`;
  return `${years}a ${remMonths}m`;
}
