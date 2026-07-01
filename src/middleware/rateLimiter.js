const rateLimit = require('express-rate-limit');

// Rate limit per authenticated user (falls back to IP if unauthenticated,
// e.g. on login/register where req.userId isn't set yet).
const userRateLimiter = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 60 * 1000,
  max: Number(process.env.RATE_LIMIT_MAX_REQUESTS) || 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.userId || req.ip,
  message: { message: 'Too many requests. Please slow down and try again shortly.' },
});

module.exports = userRateLimiter;
