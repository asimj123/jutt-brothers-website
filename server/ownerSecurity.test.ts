import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import bcrypt from 'bcryptjs';

const tmpDb = path.join(os.tmpdir(), `jb-owner-sec-${process.pid}-${Date.now()}.sqlite`);
const START_PASSWORD = 'StartPass123';

process.env.JB_DB_PATH = tmpDb;
delete process.env.DATABASE_URL;
delete process.env.POSTGRES_URL;
process.env.OWNER_EMAIL = 'owner@example.com';
process.env.OWNER_VERIFICATION_PASSWORD_HASH = bcrypt.hashSync(START_PASSWORD, 4);
process.env.JWT_SECRET = 'test-jwt-secret-key-for-unit-tests';

const { getDb } = await import('./db.ts');
const { loginOwnerWithEmailAndPassword, changeOwnerPassword, changeOwnerEmail, getAuthorizedOwnerEmail, validateAdminPassword } =
  await import('./ownerSecurity.ts');

const ctx = { ipAddress: '127.0.0.1', userAgent: 'test' };

test.after(() => {
  for (const suffix of ['', '-wal', '-shm']) {
    try {
      fs.unlinkSync(tmpDb + suffix);
    } catch {
      /* ignore */
    }
  }
});

test('owner can log in with the seeded credentials', async () => {
  await getDb();
  const res = await loginOwnerWithEmailAndPassword({ email: 'OWNER@example.com', password: START_PASSWORD, ...ctx });
  assert.ok(res.token);
  assert.equal(res.user?.role, 'owner');
});

test('wrong password and unknown email are rejected with the same message', async () => {
  await assert.rejects(loginOwnerWithEmailAndPassword({ email: 'owner@example.com', password: 'nope', ...ctx }), /Invalid admin email or password/);
  await assert.rejects(loginOwnerWithEmailAndPassword({ email: 'other@example.com', password: START_PASSWORD, ...ctx }), /Invalid admin email or password/);
});

test('password rules are enforced', () => {
  assert.ok(validateAdminPassword('short1'));
  assert.ok(validateAdminPassword('lettersonly'));
  assert.equal(validateAdminPassword('GoodPass99'), null);
});

test('password change requires the current password and persists', async () => {
  const login = await loginOwnerWithEmailAndPassword({ email: 'owner@example.com', password: START_PASSWORD, ...ctx });
  const userId = login.user!.id;
  await assert.rejects(changeOwnerPassword({ userId, currentPassword: 'wrong', newPassword: 'NewPass456' }), /incorrect/);
  await assert.rejects(
    changeOwnerPassword({ userId, currentPassword: START_PASSWORD, newPassword: 'NewPass456', confirmPassword: 'Mismatch1' }),
    /do not match/
  );
  await changeOwnerPassword({ userId, currentPassword: START_PASSWORD, newPassword: 'NewPass456', confirmPassword: 'NewPass456' });
  await assert.rejects(loginOwnerWithEmailAndPassword({ email: 'owner@example.com', password: START_PASSWORD, ...ctx }));
  const again = await loginOwnerWithEmailAndPassword({ email: 'owner@example.com', password: 'NewPass456', ...ctx });
  assert.ok(again.token);

  const db = await getDb();
  const row = await db.get<{ password_hash: string }>('SELECT password_hash FROM owner_security WHERE id = 1');
  assert.ok(row && row.password_hash.startsWith('$2'), 'password stored as a bcrypt hash');
});

test('email change takes effect for the next login', async () => {
  const login = await loginOwnerWithEmailAndPassword({ email: 'owner@example.com', password: 'NewPass456', ...ctx });
  await changeOwnerEmail({ userId: login.user!.id, currentPassword: 'NewPass456', newEmail: 'Boss@Example.com' });
  assert.equal(await getAuthorizedOwnerEmail(), 'boss@example.com');
  await assert.rejects(loginOwnerWithEmailAndPassword({ email: 'owner@example.com', password: 'NewPass456', ...ctx }));
  const res = await loginOwnerWithEmailAndPassword({ email: 'boss@example.com', password: 'NewPass456', ...ctx });
  assert.ok(res.token);
});
