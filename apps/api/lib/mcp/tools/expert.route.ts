import { defineTool } from '../define';
import { routeMessage, routeMessageSchema } from '../../domain/router';

/**
 * Bot calls this BEFORE replying. Output:
 *   { expertId, expertType, confidence, source }
 *
 * Bot uses `expertType` to pick voice/persona for the reply, and `expertId`
 * to load any per-expert knowledge later (Phase 3 RAG).
 */
export const expertRoute = defineTool({
  name: 'expert.route',
  description:
    "Classify a free-text message and resolve to the user's matching expert. Falls back to Concierge when ambiguous or LLM unavailable.",
  schema: routeMessageSchema,
  handler: async (ctx, input) => {
    const result = await routeMessage(ctx.userId, input.message);
    return {
      expertId: result.expertId,
      expertType: result.expertType,
      confidence: result.confidence,
      source: result.source,
    };
  },
});
