/**
 * Domain errors — typed, mapped to HTTP status by `fail()` in response.ts.
 */
export class AppError extends Error {
  constructor(
    public readonly code: string,
    public readonly statusCode: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const Errors = {
  badRequest: (msg = 'Bad request', details?: unknown) =>
    new AppError('BAD_REQUEST', 400, msg, details),
  unauthorized: (msg = 'Unauthorized') => new AppError('UNAUTHORIZED', 401, msg),
  forbidden: (msg = 'Forbidden') => new AppError('FORBIDDEN', 403, msg),
  notFound: (msg = 'Not found') => new AppError('NOT_FOUND', 404, msg),
  conflict: (msg = 'Conflict') => new AppError('CONFLICT', 409, msg),
  unprocessable: (msg = 'Unprocessable entity', details?: unknown) =>
    new AppError('UNPROCESSABLE', 422, msg, details),
  rateLimit: (msg = 'Too many requests') => new AppError('RATE_LIMITED', 429, msg),
  internal: (msg = 'Internal server error') => new AppError('INTERNAL', 500, msg),
  serviceUnavailable: (msg = 'Service unavailable') =>
    new AppError('SERVICE_UNAVAILABLE', 503, msg),
} as const;
