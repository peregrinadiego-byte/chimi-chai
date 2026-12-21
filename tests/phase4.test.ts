import assert from 'node:assert/strict';
import { isCloudConfigured } from '../api/_lib/db';
import { isHttpEnvironment } from '../src/lib/authClient';

// Sin variables de entorno, isCloudConfigured debe ser false
const prevDb = process.env.DATABASE_URL;
const prevSecret = process.env.BETTER_AUTH_SECRET;
delete process.env.DATABASE_URL;
delete process.env.BETTER_AUTH_SECRET;
assert.equal(isCloudConfigured(), false);

// Con ambas variables configuradas, debe ser true
process.env.DATABASE_URL = 'postgres://user:pass@localhost:5432/test';
process.env.BETTER_AUTH_SECRET = 'a-very-long-test-secret-for-better-auth';
assert.equal(isCloudConfigured(), true);

// Restaurar entorno
if (prevDb !== undefined) process.env.DATABASE_URL = prevDb;
else delete process.env.DATABASE_URL;
if (prevSecret !== undefined) process.env.BETTER_AUTH_SECRET = prevSecret;
else delete process.env.BETTER_AUTH_SECRET;

// En Node (sin window), isHttpEnvironment debe ser false
assert.equal(isHttpEnvironment(), false);

console.log('phase4 tests OK');
