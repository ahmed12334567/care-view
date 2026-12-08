// Per-process protection for this single-server API. No external service is needed.
export function rateLimit({ windowMs = 15 * 60 * 1000, max = 30, maxKeys = 10000 } = {}) {
  const attempts = new Map();
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [key, value] of attempts) if (value.resetAt <= now) attempts.delete(key);
  }, Math.min(windowMs, 60000));
  timer.unref();
  return (req, res, next) => {
    const key = req.ip;
    const now = Date.now();
    let entry = attempts.get(key);
    if (!entry || entry.resetAt <= now) {
      if (attempts.size >= maxKeys) attempts.delete(attempts.keys().next().value);
      entry = { count: 0, resetAt: now + windowMs };
      attempts.set(key, entry);
    }
    entry.count += 1;
    if (entry.count > max) {
      res.set('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
      return res.status(429).json({ success: false, message: 'Too many attempts; try again later' });
    }
    next();
  };
}
