import { auth } from '../../../../lib/auth/server.ts';

// Every sign-in request (send code, verify code, Google redirect, sign out) goes through here.
const handle = (request: Request): Promise<Response> => auth().handler(request);

export const GET = handle;
export const POST = handle;
