import { betterAuth } from 'better-auth';
import { getPool, isCloudConfigured } from './db.js';

function createAuth() {
  const baseURL =
    process.env.BETTER_AUTH_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000');

  const trustedOrigins = [baseURL, 'http://localhost:3000'];
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    trustedOrigins.push(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  }

  return betterAuth({
    database: getPool(),
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL,
    trustedOrigins,
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 6,
    },
  });
}

let authInstance: ReturnType<typeof createAuth> | null = null;

export function notConfiguredResponse(): Response {
  return Response.json(
    {
      error: 'CLOUD_NOT_CONFIGURED',
      message: 'La base de datos en la nube aún no está configurada en Vercel.',
    },
    { status: 503 }
  );
}

export function getAuth(): ReturnType<typeof createAuth> {
  if (!isCloudConfigured()) {
    throw new Error('Cloud auth is not configured');
  }
  if (!authInstance) {
    authInstance = createAuth();
  }
  return authInstance;
}
