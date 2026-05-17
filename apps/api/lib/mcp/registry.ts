import type { ToolDef } from './define';
import { tools } from './tools';

/**
 * MCP-style tool registry.
 *
 * Tool = một capability bot có thể gọi qua HTTPS endpoint
 * `POST /api/mcp/tools/[name]`. Spec auth: HMAC + X-User-Id (xem
 * `lib/auth/hmac.ts` và `lib/auth/context.ts#authenticateBot`).
 *
 * Đăng ký: thêm tool vào `tools/index.ts` (explicit list — không
 * side-effect import để tránh tree-shaking surprise).
 */

const registry: ReadonlyMap<string, ToolDef> = (() => {
  const m = new Map<string, ToolDef>();
  for (const t of tools) {
    if (m.has(t.name)) throw new Error(`Duplicate tool name: ${t.name}`);
    m.set(t.name, t);
  }
  return m;
})();

export function getTool(name: string): ToolDef | undefined {
  return registry.get(name);
}

export function listTools(): Array<Pick<ToolDef, 'name' | 'description'>> {
  return Array.from(registry.values()).map(({ name, description }) => ({ name, description }));
}

export type { ToolDef, ToolContext } from './define';
export { defineTool } from './define';
