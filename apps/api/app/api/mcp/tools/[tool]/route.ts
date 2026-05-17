import type { NextRequest } from 'next/server';
import { authenticateBot } from '@/lib/auth/context';
import { Errors } from '@/lib/http/error';
import { fail, ok } from '@/lib/http/response';
import { getTool, listTools } from '@/lib/mcp/registry';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * MCP-style tool endpoint.
 *
 *   POST /api/mcp/tools/<tool-name>
 *   Headers:
 *     X-Key-Id     : key identifier
 *     X-Timestamp  : ms epoch
 *     X-Signature  : hex(HMAC-SHA256(secret, canonical))
 *     X-User-Id    : user this call acts on behalf of
 *   Body: tool-specific JSON (validated by Zod schema)
 *
 * Special: GET /api/mcp/tools/_list — return available tool names (no auth,
 * but Caddy gates traffic to /mcp/* anyway). Trả về empty cho name khác '_list'.
 */

export async function GET(_req: NextRequest, ctx: { params: { tool: string } }) {
  if (ctx.params.tool === '_list') {
    return ok({ tools: listTools() });
  }
  return fail(Errors.notFound());
}

export async function POST(req: NextRequest, ctx: { params: { tool: string } }) {
  try {
    // IMPORTANT: read body once as text for HMAC verification.
    const bodyText = await req.text();
    const { userId } = await authenticateBot(req, bodyText);

    const tool = getTool(ctx.params.tool);
    if (!tool) throw Errors.notFound(`Unknown tool: ${ctx.params.tool}`);

    const json = bodyText.length > 0 ? JSON.parse(bodyText) : {};
    const input = tool.schema.parse(json);

    const result = await tool.handler({ userId }, input);
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
