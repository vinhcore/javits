import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { AppError } from './error';

/**
 * Uniform response envelope.
 * Success: { ok: true, data }
 * Error:   { ok: false, error: { code, message, details? } }
 */

export function ok<T>(data: T, init?: { status?: number; headers?: HeadersInit }): NextResponse {
  return NextResponse.json({ ok: true, data }, init);
}

export function fail(error: unknown): NextResponse {
  if (
    error instanceof AppError ||
    (error && typeof error === 'object' && 'name' in error && error.name === 'AppError')
  ) {
    const errObj = error as any;
    return NextResponse.json(
      {
        ok: false,
        error: { code: errObj.code, message: errObj.message, details: errObj.details },
      },
      { status: errObj.statusCode ?? 422 },
    );
  }

  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Validation failed',
          details: error.flatten(),
        },
      },
      { status: 400 },
    );
  }

  // Unhandled — log full stack but never leak to client
  // eslint-disable-next-line no-console
  console.error('[unhandled]', error);
  return NextResponse.json(
    { ok: false, error: { code: 'INTERNAL', message: 'Internal server error' } },
    { status: 500 },
  );
}
