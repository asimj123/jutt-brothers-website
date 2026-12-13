import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import bcrypt from 'bcryptjs';

const tmpDb = path.join(os.tmpdir(), `jb-owner-sec-${process.pid}-${Date.now()}.sqlite`);
const TEST_OWNER_PASS = `Verify-${crypto.randomInt(100000, 999999)}`;

process.env.JB_DB_PATH = tmpDb;
process.env.OWNER_EMAIL = 'asimj1234567@gmail.com';
process.env.OWNER_VERIFICATION_PASSWORD_HASH = bcrypt.hashSync(TEST_OWNER_PASS, 8);
process.env.JWT_SECRET = 'test-jwt-secret-key-for-unit-tests';
process.env.CSRF_SECRET = 'test-csrf-secret-key-for-unit-tests';

const { db, initSchema } = await import('./db.ts');
const {
  loginOwnerWithEmailAndPassword,
  changeOwnerVerificationPassword,
  getAuthorizedOwnerEmail,
} = await import('./ownerSecurity.ts');

initSchema();

test.after(() => {
  try {
    const defaultHash = bcrypt.hashSync('Admin123!', 10);
    db.prepare('UPDATE owner_security SET password_hash = ? WHERE authorized_email = ?').run(defaultHash, 'asimj1234567@gmail.com');
    db.prepare('UPDATE users SET password_hash = ? WHERE email = ?').run(defaultHash, 'asimj1234567@gmail.com');
  } catch {
    // ignore
  }
  try {
    db.close();
  } catch {
    // ignore
  }
  for (const suffix of ['', '-wal', '-shm']) {
    const file = `${tmpDb}${suffix}`;
    if (fs.existsSync(file)) fs.unlinkSync(file);
  }
});

test('Authorized owner email is restricted', () => {
  assert.equal(getAuthorizedOwnerEmail(), 'asimj1234567@gmail.com');
});

test('Rejects unauthorized email addresses without creating owner session', () => {
  assert.throws(
    () =>
      loginOwnerWithEmailAndPassword({
        email: 'intruder@example.com',
        password: TEST_OWNER_PASS,
        ipAddress: '127.0.0.1',
        userAgent: 'TestSuite',
      }),
    (err: any) => err.statusCode === 403
  );
});

test('Rejects wrong password and does not provision owner', () => {
  assert.throws(
    () =>
      loginOwnerWithEmailAndPassword({
        email: 'asimj1234567@gmail.com',
        password: 'wrong-password',
        ipAddress: '127.0.0.1',
        userAgent: 'TestSuite',
      }),
    (err: any) => err.statusCode === 401
  );
});

test('Direct admin email + password login provisions owner session and supports password rotation', () => {
  const authResult = loginOwnerWithEmailAndPassword({
    email: 'asimj1234567@gmail.com',
    password: TEST_OWNER_PASS,
    ipAddress: '127.0.0.1',
    userAgent: 'TestSuite',
  });
  assert.ok(authResult.token);
  assert.equal(authResult.user?.email, 'asimj1234567@gmail.com');
  assert.equal(authResult.user?.role, 'owner');

  // Rotate admin password
  const rotatedPass = 'RotatedOwnerSecret#2026';
  changeOwnerVerificationPassword({
    userId: authResult.user!.id,
    currentPassword: TEST_OWNER_PASS,
    newPassword: rotatedPass,
    ipAddress: '127.0.0.1',
  });

  // Old password must fail
  assert.throws(() =>
    loginOwnerWithEmailAndPassword({
      email: 'asimj1234567@gmail.com',
      password: TEST_OWNER_PASS,
      ipAddress: '127.0.0.1',
      userAgent: 'TestSuite',
    })
  );

  // Rotated password succeeds directly
  const rotatedAuth = loginOwnerWithEmailAndPassword({
    email: 'asimj1234567@gmail.com',
    password: rotatedPass,
    ipAddress: '127.0.0.1',
    userAgent: 'TestSuite',
  });
  assert.equal(rotatedAuth.user?.email, 'asimj1234567@gmail.com');
});
