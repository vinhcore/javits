import type { ZodTypeAny, z } from 'zod';

/**
 * Tool definition primitives — separate file để tránh circular import
 * giữa registry và tools/.
 */

export interface ToolContext {
  userId: string;
}

export interface ToolDef {
  name: string;
  description: string;
  schema: ZodTypeAny;
  handler: (ctx: ToolContext, input: unknown) => Promise<unknown>;
}

/**
 * Define a tool with type-inferred handler input.
 *
 * @example
 *   export const expenseAdd = defineTool({
 *     name: 'expense.add',
 *     description: 'Record a new expense',
 *     schema: createExpenseSchema,
 *     handler: async (ctx, input) => createExpense(ctx.userId, input),
 *   });
 */
export function defineTool<S extends ZodTypeAny, O>(opts: {
  name: string;
  description: string;
  schema: S;
  handler: (ctx: ToolContext, input: z.infer<S>) => Promise<O>;
}): ToolDef {
  return opts as unknown as ToolDef;
}
