function requestLogger(req, res, next) {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    const userStr = req.user ? `[${req.user.role}:${req.user.email}]` : '[guest]';
    // Only log non-static asset routes to keep console clean
    if (!req.originalUrl.startsWith('/css') && !req.originalUrl.startsWith('/js') && !req.originalUrl.startsWith('/favicon')) {
      console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms ${userStr}`);
    }
  });
  next();
}

module.exports = { requestLogger };
