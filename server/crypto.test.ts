import test from 'node:test';
import assert from 'node:assert/strict';
import { decryptCpf, encryptCpf, hashCpfForIndex, hashPassword, verifyPassword } from './crypto';

test('encryptCpf and decryptCpf perform authenticated AES-256-GCM roundtrip', () => {
  const original = '52998224725';
  const encrypted = encryptCpf(original);

  assert.ok(encrypted.startsWith('v1:'), 'Ciphertext must use v1 AES-256-GCM envelope');
  assert.notEqual(encrypted, original);
  assert.notEqual(encrypted, Buffer.from(original).toString('base64'));
  assert.equal(decryptCpf(encrypted), original);

  // Two encryptions of the same CPF must yield distinct IVs and ciphertexts
  const encrypted2 = encryptCpf(original);
  assert.notEqual(encrypted, encrypted2);
  assert.equal(decryptCpf(encrypted2), original);
});

test('decryptCpf rejects tampered ciphertext (GCM authentication tag check)', () => {
  const encrypted = encryptCpf('11144477735');
  const parts = encrypted.split(':');
  const tamperedData = parts[3].slice(0, -2) + 'AA';
  const tampered = [parts[0], parts[1], parts[2], tamperedData].join(':');
  assert.throws(() => decryptCpf(tampered));
});

test('hashCpfForIndex produces deterministic HMAC digest for uniqueness checks', () => {
  const h1 = hashCpfForIndex('529.982.247-25');
  const h2 = hashCpfForIndex('52998224725');
  assert.equal(h1, h2);
  assert.equal(h1.length, 64);
});

test('hashPassword and verifyPassword use scrypt with unique salts', () => {
  const hash1 = hashPassword('ClinicaSegura2026!');
  const hash2 = hashPassword('ClinicaSegura2026!');

  assert.notEqual(hash1, hash2);
  assert.ok(hash1.startsWith('scrypt:'));
  assert.equal(verifyPassword('ClinicaSegura2026!', hash1), true);
  assert.equal(verifyPassword('SenhaErrada', hash1), false);
  assert.equal(verifyPassword('qualquer', 'UNCLAIMED'), false);
});
