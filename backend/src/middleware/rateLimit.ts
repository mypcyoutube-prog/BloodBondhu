import { NextFunction, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env';

const jsonMessage = (code: string, message: string) => ({
  success: false,
  error: { code, message }
});

const passthrough = (_req: Request, _res: Response, next: NextFunction): void => {
  next();
};

const wrap = (limiter: ReturnType<typeof rateLimit>) =>
  env.NODE_ENV === 'test' ? passthrough : limiter;

export const generalLimiter = wrap(
  rateLimit({
    windowMs: 60_000,
    limit: 100,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: jsonMessage('rate_limited', 'Too many requests, please slow down')
  })
);

export const authLimiter = wrap(
  rateLimit({
    windowMs: 15 * 60_000,
    limit: 10,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: (req: Request): string => `${req.ip ?? 'unknown'}:${req.body?.phone ?? ''}`,
    message: jsonMessage('rate_limited', 'Too many auth attempts, try again later')
  })
);

export const noticesLimiter = wrap(
  rateLimit({
    windowMs: 60 * 60_000,
    limit: 60,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: jsonMessage('rate_limited', 'Too many notice actions, try again later')
  })
);

/* Deletion-OTP requests: daily cap per user (authenticated app flow) or per
   IP (public web flow), on top of the per-phone caps inside the OTP service. */
export const deletionOtpLimiter = wrap(
  rateLimit({
    windowMs: 24 * 60 * 60_000,
    limit: 5,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: (req: Request): string =>
      `deletion-otp:${req.user?.id ?? 'anon'}:${req.ip ?? 'unknown'}`,
    message: jsonMessage('otp_daily_limit', 'Daily message limit reached. Try again tomorrow.')
  })
);
