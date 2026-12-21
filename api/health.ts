import { isCloudConfigured } from './_lib/db.js';

export async function GET(): Promise<Response> {
  return Response.json({
    ok: true,
    cloudConfigured: isCloudConfigured(),
  });
}
