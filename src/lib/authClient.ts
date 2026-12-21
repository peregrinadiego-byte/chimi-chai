import { createAuthClient } from 'better-auth/react';

export function isHttpEnvironment(): boolean {
  return (
    typeof window !== 'undefined' &&
    (window.location.protocol === 'http:' || window.location.protocol === 'https:')
  );
}

export const authClient = createAuthClient({
  baseURL: isHttpEnvironment() ? window.location.origin : 'http://localhost:3000',
});
