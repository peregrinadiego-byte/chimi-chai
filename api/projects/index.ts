import { getAuth, notConfiguredResponse } from '../_lib/auth.js';
import { ensureProjectsTable, getPool, isCloudConfigured } from '../_lib/db.js';

export async function GET(request: Request): Promise<Response> {
  if (!isCloudConfigured()) return notConfiguredResponse();
  const session = await getAuth().api.getSession({ headers: request.headers });
  if (!session?.user) {
    return Response.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  }

  await ensureProjectsTable();
  const res = await getPool().query(
    `SELECT id, name, discipline, version, updated_at
     FROM ez_projects
     WHERE user_id = $1
     ORDER BY updated_at DESC`,
    [session.user.id]
  );

  return Response.json({ projects: res.rows });
}

export async function POST(request: Request): Promise<Response> {
  if (!isCloudConfigured()) return notConfiguredResponse();
  const session = await getAuth().api.getSession({ headers: request.headers });
  if (!session?.user) {
    return Response.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'INVALID_JSON' }, { status: 400 });
  }

  const project = body?.project;
  const resources = Array.isArray(body?.resources) ? body.resources : [];
  const expectedVersion = typeof body?.expectedVersion === 'number' ? body.expectedVersion : undefined;
  const force = Boolean(body?.force);

  if (!project || typeof project.id !== 'string' || typeof project.name !== 'string') {
    return Response.json({ error: 'INVALID_PROJECT' }, { status: 400 });
  }

  await ensureProjectsTable();
  const db = getPool();

  const existing = await db.query(
    `SELECT version, updated_at FROM ez_projects WHERE user_id = $1 AND id = $2`,
    [session.user.id, project.id]
  );

  if (existing.rows.length > 0 && !force && expectedVersion !== undefined) {
    const serverVersion = Number(existing.rows[0].version);
    if (serverVersion > expectedVersion) {
      return Response.json(
        {
          error: 'VERSION_CONFLICT',
          serverVersion,
          serverUpdatedAt: existing.rows[0].updated_at,
        },
        { status: 409 }
      );
    }
  }

  const nextVersion = existing.rows.length > 0 ? Number(existing.rows[0].version) + 1 : 1;
  const discipline = typeof project.discipline === 'string' ? project.discipline : 'arquitectura';

  const saved = await db.query(
    `INSERT INTO ez_projects (id, user_id, name, discipline, data, resources, version, updated_at)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7, NOW())
     ON CONFLICT (user_id, id) DO UPDATE SET
       name = EXCLUDED.name,
       discipline = EXCLUDED.discipline,
       data = EXCLUDED.data,
       resources = EXCLUDED.resources,
       version = EXCLUDED.version,
       updated_at = NOW()
     RETURNING version, updated_at`,
    [project.id, session.user.id, project.name, discipline, JSON.stringify(project), JSON.stringify(resources), nextVersion]
  );

  return Response.json({
    ok: true,
    version: saved.rows[0].version,
    updatedAt: saved.rows[0].updated_at,
  });
}
