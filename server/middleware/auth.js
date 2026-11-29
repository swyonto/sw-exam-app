import { parseCookies, verifySessionToken } from "../security.js";

export const COOKIE_NAME = "niit_exam_session";
const COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const CSP_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
].join("; ");

export function createSecurityHeaders(isProd = false) {
  return function securityHeadersMiddleware(_req, res, next) {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader(
      "Permissions-Policy",
      "camera=(), microphone=(), geolocation=()"
    );
    res.setHeader("Content-Security-Policy", CSP_POLICY);
    if (isProd) {
      res.setHeader(
        "Strict-Transport-Security",
        "max-age=31536000; includeSubDomains"
      );
    }
    next();
  };
}

export const securityHeaders = createSecurityHeaders(false);

export function setSessionCookie(res, token, isProd) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    maxAge: COOKIE_MAX_AGE_MS,
    path: "/",
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(COOKIE_NAME, { path: "/" });
}

export function createAuthMiddleware({ store, sessionSecret }) {
  async function requireAuth(req, res, next) {
    try {
      const cookies = parseCookies(req.headers.cookie);
      const payload = verifySessionToken(cookies[COOKIE_NAME], sessionSecret);
      if (!payload || !payload.userId) {
        return res.status(401).json({ error: "Authentication required" });
      }
      const user = await store.findUserById(payload.userId);
      if (!user) {
        return res.status(401).json({ error: "Session user not found" });
      }
      req.user = user;
      next();
    } catch (err) {
      next(err);
    }
  }

  function requireAdmin(req, res, next) {
    if (!req.user || req.user.role !== "admin") {
      return res.status(403).json({ error: "Admin access required" });
    }
    next();
  }

  return { requireAuth, requireAdmin };
}

