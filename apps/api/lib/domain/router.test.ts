import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../db', () => ({
  db: {
    expert: { findFirst: vi.fn() },
  },
}));

const generateMock = vi.fn();
vi.mock('../llm', () => ({
  getLLMForUser: vi.fn(async () => ({ generate: generateMock })),
}));

import { db } from '../db';
import {
  classifyIntent,
  heuristicRoute,
  resolveExpertId,
  routeMessage,
  ExpertType,
} from './router';

const findFirst = vi.mocked(db.expert.findFirst);

beforeEach(() => {
  generateMock.mockReset();
  findFirst.mockReset();
});

describe('heuristicRoute — pure', () => {
  it('routes "ăn trưa 50k" → MONEY (amount detected)', () => {
    const r = heuristicRoute('ăn trưa 50k');
    expect(r?.expertType).toBe(ExpertType.MONEY);
    expect(r?.confidence).toBeGreaterThanOrEqual(0.9);
  });

  it('routes "1.2m sách kindle" → MONEY', () => {
    const r = heuristicRoute('1.2m sách kindle');
    expect(r?.expertType).toBe(ExpertType.MONEY);
  });

  it('routes "tôi muốn học UI/UX, duy trì 30 phút mỗi ngày" → GOAL_HABIT', () => {
    const r = heuristicRoute('tôi muốn học UI/UX, duy trì 30 phút mỗi ngày');
    expect(r?.expertType).toBe(ExpertType.GOAL_HABIT);
  });

  it('routes "deadline webapp 30/6 còn task gì?" → PM', () => {
    const r = heuristicRoute('deadline webapp 30/6 còn task gì?');
    expect(r?.expertType).toBe(ExpertType.PM);
  });

  it('routes "hôm nay sao?" → CONCIERGE', () => {
    const r = heuristicRoute('hôm nay sao?');
    expect(r?.expertType).toBe(ExpertType.CONCIERGE);
  });

  it('routes "Sáng nhé!" → CONCIERGE', () => {
    const r = heuristicRoute('Sáng nhé!');
    expect(r?.expertType).toBe(ExpertType.CONCIERGE);
  });

  it('routes "streak chạy bộ" → GOAL_HABIT', () => {
    const r = heuristicRoute('streak chạy bộ');
    expect(r?.expertType).toBe(ExpertType.GOAL_HABIT);
  });

  it('routes "cắt scope feature Y, lùi launch?" → PM', () => {
    const r = heuristicRoute('cắt scope feature Y, lùi launch?');
    expect(r?.expertType).toBe(ExpertType.PM);
  });

  it('returns null on ambiguous "đặt mục tiêu chi tiêu" (habit + money)', () => {
    // Both HABIT_KEYWORDS ("mục tiêu") and MONEY_KEYWORDS ("chi tiêu") match — caller falls back to LLM.
    const r = heuristicRoute('đặt mục tiêu chi tiêu mỗi tháng');
    expect(r).toBeNull();
  });

  it('returns null on empty / pure unknown text', () => {
    expect(heuristicRoute('')).toBeNull();
    expect(heuristicRoute('zzz qqq')).toBeNull();
  });

  it('routes plain "5tr tiền nhà" → MONEY', () => {
    const r = heuristicRoute('5tr tiền nhà');
    expect(r?.expertType).toBe(ExpertType.MONEY);
  });
});

describe('classifyIntent — heuristic short-circuit', () => {
  it('does not call the LLM when heuristic matches', async () => {
    const r = await classifyIntent('ăn trưa 50k', 'u1');
    expect(r.expertType).toBe(ExpertType.MONEY);
    expect(r.source).toBe('heuristic');
    expect(generateMock).not.toHaveBeenCalled();
  });

  it('falls back to CONCIERGE when no userId and heuristic misses', async () => {
    const r = await classifyIntent('zzzz qqq');
    expect(r.expertType).toBe(ExpertType.CONCIERGE);
    expect(r.source).toBe('fallback');
    expect(generateMock).not.toHaveBeenCalled();
  });
});

describe('classifyIntent — LLM fallback', () => {
  it('uses LLM verdict when heuristic is ambiguous and confidence ≥ threshold', async () => {
    generateMock.mockResolvedValue({
      text: '{"expert_type":"PM","confidence":0.82}',
    });
    const r = await classifyIntent('đặt mục tiêu chi tiêu mỗi tháng', 'u1');
    expect(r.expertType).toBe(ExpertType.PM);
    expect(r.source).toBe('llm');
    expect(r.confidence).toBeCloseTo(0.82);
  });

  it('falls back to CONCIERGE when LLM confidence < 0.6', async () => {
    generateMock.mockResolvedValue({
      text: '{"expert_type":"PM","confidence":0.4}',
    });
    const r = await classifyIntent('hmm', 'u1');
    expect(r.expertType).toBe(ExpertType.CONCIERGE);
    expect(r.source).toBe('fallback');
  });

  it('falls back to CONCIERGE on invalid JSON', async () => {
    generateMock.mockResolvedValue({ text: 'sorry not json' });
    const r = await classifyIntent('xyz qpr', 'u1');
    expect(r.expertType).toBe(ExpertType.CONCIERGE);
    expect(r.source).toBe('fallback');
  });

  it('falls back to CONCIERGE on schema mismatch', async () => {
    generateMock.mockResolvedValue({
      text: '{"expert_type":"INVALID","confidence":0.9}',
    });
    const r = await classifyIntent('xyz qpr', 'u1');
    expect(r.expertType).toBe(ExpertType.CONCIERGE);
    expect(r.source).toBe('fallback');
  });

  it('strips ```json fences before parsing LLM output', async () => {
    generateMock.mockResolvedValue({
      text: '```json\n{"expert_type":"GOAL_HABIT","confidence":0.9}\n```',
    });
    const r = await classifyIntent('xyz qpr', 'u1');
    expect(r.expertType).toBe(ExpertType.GOAL_HABIT);
    expect(r.source).toBe('llm');
  });

  it('falls back to CONCIERGE when LLM throws (e.g. no key configured)', async () => {
    const { getLLMForUser } = await import('../llm');
    vi.mocked(getLLMForUser).mockRejectedValueOnce(new Error('no key'));
    const r = await classifyIntent('asd', 'u1');
    expect(r.expertType).toBe(ExpertType.CONCIERGE);
    expect(r.source).toBe('fallback');
  });
});

describe('resolveExpertId', () => {
  it('returns the matching expert when enabled', async () => {
    findFirst.mockResolvedValueOnce({
      id: 'exp-money',
      type: ExpertType.MONEY,
    } as never);
    const r = await resolveExpertId('u1', ExpertType.MONEY);
    expect(r).toEqual({ expertId: 'exp-money', expertType: ExpertType.MONEY });
  });

  it('falls back to Concierge when target expert is disabled/missing', async () => {
    findFirst
      .mockResolvedValueOnce(null) // target lookup miss
      .mockResolvedValueOnce({
        id: 'exp-concierge',
        type: ExpertType.CONCIERGE,
      } as never);

    const r = await resolveExpertId('u1', ExpertType.PM);
    expect(r.expertId).toBe('exp-concierge');
    expect(r.expertType).toBe(ExpertType.CONCIERGE);
  });

  it('throws unprocessable when even Concierge is missing (signup seed not run)', async () => {
    findFirst.mockResolvedValue(null);
    await expect(resolveExpertId('u1', ExpertType.PM)).rejects.toMatchObject({
      code: 'UNPROCESSABLE',
    });
  });
});

describe('routeMessage — end-to-end', () => {
  it('returns expertId + type + confidence + source', async () => {
    findFirst.mockResolvedValueOnce({
      id: 'exp-money',
      type: ExpertType.MONEY,
    } as never);

    const r = await routeMessage('u1', 'ăn trưa 50k');
    expect(r.expertId).toBe('exp-money');
    expect(r.expertType).toBe(ExpertType.MONEY);
    expect(r.source).toBe('heuristic');
    expect(generateMock).not.toHaveBeenCalled();
  });
});
