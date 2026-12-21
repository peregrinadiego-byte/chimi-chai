import { getAuth, notConfiguredResponse } from '../_lib/auth.js';
import { ensureProjectsTable, getPool, isCloudConfigured } from '../_lib/db.js';

function extractId(request: Request): string {
  const parts = new URL(request.url).pathname.split('/').filter(Boolean);
  return decodeURIComponent(parts[parts.length - 1] || '');
}

export async function GET(request: Request): Promise<Response> {
  if (!isCloudConfigured()) return notConfiguredResponse();
  const session = await getAuth().api.getSession({ headers: request.headers });
  if (!session?.user) {
    return Response.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  }

  const id = extractId(request);
  if (!id) return Response.json({ error: 'MISSING_ID' }, { status: 400 });

  await ensureProjectsTable();
  const res = await getPool().query(
    `SELECT data, resources, version, updated_at FROM ez_projects WHERE user_id = $1 AND id = $2`,
    [session.user.id, id]
  );

  if (res.rows.length === 0) {
    return Response.json({ error: 'NOT_FOUND' }, { status: 404 });
  }

  return Response.json({
    project: res.rows[0].data,
    resources: res.rows[0].resources,
    version: res.rows[0].version,
    updatedAt: res.rows[0].updated_at,
  });
}

export async function DELETE(request: Request): Promise<Response> {
  if (!isCloudConfigured()) return notConfiguredResponse();
  const session = await getAuth().api.getSession({ headers: request.headers });
  if (!session?.user) {
    return Response.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  }

  const id = extractId(request);
  if (!id) return Response.json({ error: 'MISSING_ID' }, { status: 400 });

  await ensureProjectsTable();
  await getPool().query(`DELETE FROM ez_projects WHERE user_id = $1 AND id = $2`, [session.user.id, id]);
  return Response.json({ ok: true });
}
