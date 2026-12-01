import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculatePetAgeLabel,
  formatCpf,
  formatMonthLabelPt,
  groupAppointmentsByMonth,
  hasAppointmentConflict,
  maskCpf,
  validateCpf,
  validateEmail,
} from './clinicRules';

test('validateCpf accepts valid Brazilian CPFs and rejects invalid ones', () => {
  assert.equal(validateCpf('52998224725'), true);
  assert.equal(validateCpf('529.982.247-25'), true);
  assert.equal(validateCpf('111.111.111-11'), false);
  assert.equal(validateCpf('529.982.247-26'), false);
  assert.equal(validateCpf('12345'), false);
});

test('formatCpf and maskCpf format and protect PII according to LGPD', () => {
  assert.equal(formatCpf('52998224725'), '529.982.247-25');
  assert.equal(maskCpf('52998224725'), '***.982.247-**');
  assert.equal(maskCpf('123'), '***.***.***-**');
});

test('validateEmail validates standard email addresses', () => {
  assert.equal(validateEmail('camila@verdevida.vet.br'), true);
  assert.equal(validateEmail('invalido@'), false);
  assert.equal(validateEmail('sem-arroba.com'), false);
});

test('groupAppointmentsByMonth groups and sorts chronologically by month, date, and time', () => {
  const sample = [
    { id: 1, data_consulta: '2027-01-15', horario: '14:00', status: 'Agendada' },
    { id: 2, data_consulta: '2026-12-20', horario: '16:30', status: 'Confirmada' },
    { id: 3, data_consulta: '2026-12-20', horario: '09:00', status: 'Agendada' },
    { id: 4, data_consulta: '2026-12-05', horario: '10:00', status: 'Concluída' },
  ];

  const grouped = groupAppointmentsByMonth(sample);
  assert.equal(grouped.length, 2);
  assert.equal(grouped[0].monthKey, '2026-12');
  assert.equal(grouped[0].monthLabel, 'Dezembro de 2026');
  assert.deepEqual(
    grouped[0].items.map((i) => i.id),
    [4, 3, 2]
  );
  assert.equal(grouped[1].monthKey, '2027-01');
  assert.equal(formatMonthLabelPt('2027-01'), 'Janeiro de 2027');
});

test('hasAppointmentConflict detects time slot clashes excluding canceled and self', () => {
  const existing = [
    { id: 10, data_consulta: '2026-12-10', horario: '10:00', status: 'Confirmada' },
    { id: 11, data_consulta: '2026-12-10', horario: '11:00', status: 'Cancelada' },
  ];

  assert.equal(
    hasAppointmentConflict(existing, {
      data_consulta: '2026-12-10',
      horario: '10:00',
      status: 'Agendada',
    }),
    true
  );

  // Editing the same appointment should not conflict with itself
  assert.equal(
    hasAppointmentConflict(existing, {
      id: 10,
      data_consulta: '2026-12-10',
      horario: '10:00',
      status: 'Confirmada',
    }),
    false
  );

  // Slot occupied only by a canceled appointment is free
  assert.equal(
    hasAppointmentConflict(existing, {
      data_consulta: '2026-12-10',
      horario: '11:00',
      status: 'Agendada',
    }),
    false
  );
});

test('calculatePetAgeLabel computes accurate years and months', () => {
  const ref = new Date(2026, 11, 1); // Dec 1, 2026
  assert.equal(calculatePetAgeLabel('2023-06-01', ref), '3a 6m');
  assert.equal(calculatePetAgeLabel('2026-07-01', ref), '5 meses');
});
