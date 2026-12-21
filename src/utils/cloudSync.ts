import { Project, Resource } from '../types/apu';
import { isHttpEnvironment } from '../lib/authClient';

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'pending' | 'conflict' | 'offline';

export interface CloudProjectSummary {
  id: string;
  name: string;
  discipline: string;
  version: number;
  updated_at: string;
}

const PENDING_KEY = 'ezapu_sync_pending';
const VERSIONS_KEY = 'ezapu_cloud_versions';

export function markPendingSync(projectId: string): void {
  try {
    localStorage.setItem(PENDING_KEY, projectId);
  } catch {
    // ignore
  }
}

export function clearPendingSync(): void {
  try {
    localStorage.removeItem(PENDING_KEY);
  } catch {
    // ignore
  }
}

export function hasPendingSync(): string | null {
  try {
    return localStorage.getItem(PENDING_KEY);
  } catch {
    return null;
  }
}

export function getStoredCloudVersion(projectId: string): number | undefined {
  try {
    const raw = localStorage.getItem(VERSIONS_KEY);
    if (!raw) return undefined;
    const map = JSON.parse(raw) as Record<string, number>;
    return typeof map[projectId] === 'number' ? map[projectId] : undefined;
  } catch {
    return undefined;
  }
}

export function setStoredCloudVersion(projectId: string, version: number): void {
  try {
    const raw = localStorage.getItem(VERSIONS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    map[projectId] = version;
    localStorage.setItem(VERSIONS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export async function checkCloudStatus(): Promise<{ ok: boolean; cloudConfigured: boolean }> {
  if (!isHttpEnvironment()) return { ok: false, cloudConfigured: false };
  try {
    const res = await fetch('/api/health', { credentials: 'include' });
    if (!res.ok) return { ok: false, cloudConfigured: false };
    const data = await res.json();
    return { ok: Boolean(data?.ok), cloudConfigured: Boolean(data?.cloudConfigured) };
  } catch {
    return { ok: false, cloudConfigured: false };
  }
}

export async function listCloudProjects(): Promise<CloudProjectSummary[]> {
  if (!isHttpEnvironment()) return [];
  const res = await fetch('/api/projects', { credentials: 'include' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  return Array.isArray(data?.projects) ? data.projects : [];
}

export async function fetchCloudProject(
  id: string
): Promise<{ project: Project; resources: Resource[]; version: number; updatedAt: string }> {
  const res = await fetch(`/api/projects/${encodeURIComponent(id)}`, { credentials: 'include' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export type SaveCloudResult =
  | { ok: true; version: number; updatedAt: string }
  | { ok: false; conflict: true; serverVersion: number }
  | { ok: false; conflict?: false; error: string };

export async function saveCloudProject(
  project: Project,
  resources: Resource[],
  expectedVersion?: number,
  force = false
): Promise<SaveCloudResult> {
  if (!isHttpEnvironment()) return { ok: false, error: 'OFFLINE_ENV' };
  try {
    const res = await fetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ project, resources, expectedVersion, force }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 409) {
      return { ok: false, conflict: true, serverVersion: Number(data?.serverVersion || 0) };
    }
    if (!res.ok) {
      return { ok: false, error: data?.error || `HTTP ${res.status}` };
    }
    setStoredCloudVersion(project.id, Number(data.version));
    clearPendingSync();
    return { ok: true, version: Number(data.version), updatedAt: String(data.updatedAt || '') };
  } catch (err) {
    markPendingSync(project.id);
    return { ok: false, error: err instanceof Error ? err.message : 'NETWORK_ERROR' };
  }
}

export async function deleteCloudProject(id: string): Promise<void> {
  const res = await fetch(`/api/projects/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}
