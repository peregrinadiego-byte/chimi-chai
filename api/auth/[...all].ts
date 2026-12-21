import { getAuth, notConfiguredResponse } from '../_lib/auth';
import { isCloudConfigured } from '../_lib/db';

async function handle(request: Request): Promise<Response> {
  if (!isCloudConfigured()) return notConfiguredResponse();
  return getAuth().handler(request);
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
