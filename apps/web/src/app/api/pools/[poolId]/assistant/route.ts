import { answerAsk } from '../../../../../lib/assistant/ask.ts';
import { assistantModel } from '../../../../../lib/assistant/server.ts';
import { getCurrentUser } from '../../../../../lib/auth/server.ts';
import { database } from '../../../../../lib/db.ts';
import { importCaps } from '../../../../../lib/import/server.ts';

/**
 * The pool assistant (#370): runs one ask and streams its steps, one JSON event per line. Only
 * JSON bodies are accepted, so other sites can't send asks with the person's cookie.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ poolId: string }> },
): Promise<Response> {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: 'Sign in to use the assistant.' }, { status: 401 });
  const model = assistantModel();
  if (!model) return Response.json({ error: 'The assistant is off.' }, { status: 404 });
  const { poolId } = await params;
  return answerAsk(request, {
    db: database().db,
    userId: user.id,
    poolId,
    model,
    caps: importCaps(),
    now: () => new Date(),
  });
}
