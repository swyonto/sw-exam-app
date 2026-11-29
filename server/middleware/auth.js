import { parseCookies, verifySessionToken } from "../security.js";

export const COOKIE_NAME = "niit_exam_session";
const COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export function securityHeaders(_req, res, next) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
}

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

