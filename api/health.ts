import { isCloudConfigured } from './_lib/db';

export async function GET(): Promise<Response> {
  return Response.json({
    ok: true,
    cloudConfigured: isCloudConfigured(),
  });
}
