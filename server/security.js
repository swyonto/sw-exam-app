import crypto from "node:crypto";

const SCRYPT_KEYLEN = 64;
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days persistent session

const JWT_HEADER_B64 = Buffer.from(
  JSON.stringify({ alg: "HS256", typ: "JWT" })
).toString("base64url");

/**
 * Hash a plaintext password with a random 16-byte salt using scrypt.
 */
export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto
    .scryptSync(String(password), salt, SCRYPT_KEYLEN)
    .toString("hex");
  return `${salt}:${derived}`;
}

/**
 * Constant-time password verification against a stored `salt:hash` string.
 */
export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, expectedHex] = storedHash.split(":");
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(String(password), salt, SCRYPT_KEYLEN);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

/**
 * Sign a standard 3-part HS256 JWT (`header.payload.signature`).
 */
export function signSessionToken(payload, secret) {
  const nowSec = Math.floor(Date.now() / 1000);
  const bodyB64 = Buffer.from(
    JSON.stringify({
      sub: String(payload.userId),
      userId: payload.userId,
      role: payload.role,
      iat: nowSec,
      exp: nowSec + SESSION_TTL_SECONDS,
    })
  ).toString("base64url");

  const signingInput = `${JWT_HEADER_B64}.${bodyB64}`;
  const sig = crypto
    .createHmac("sha256", secret)
    .update(signingInput)
    .digest("base64url");
  return `${signingInput}.${sig}`;
}

/**
 * Verify an HS256 JWT signature, algorithm header, and expiration. Returns payload or null.
 */
export function verifySessionToken(token, secret) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const [headerB64, bodyB64, sig] = parts;
  if (!headerB64 || !bodyB64 || !sig) return null;

  const signingInput = `${headerB64}.${bodyB64}`;
  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(signingInput)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const header = JSON.parse(
      Buffer.from(headerB64, "base64url").toString("utf8")
    );
    if (header?.alg !== "HS256" || header?.typ !== "JWT") return null;

    const parsed = JSON.parse(
      Buffer.from(bodyB64, "base64url").toString("utf8")
    );
    const nowSec = Math.floor(Date.now() / 1000);
    if (!parsed || typeof parsed.exp !== "number" || parsed.exp < nowSec) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

/**
 * Strip `correctOption` from a question before sending it to the client during an active exam.
 */
export function stripAnswerKey(question) {
  return {
    id: question.id,
    categoryId: question.categoryId,
    questionEn: question.questionEn,
    questionHi: question.questionHi,
    options: question.options,
  };
}

/**
 * Simple sliding-window login rate limiter with bounded memory pruning.
 * ponytail: Single-process in-memory Map (ceiling: resets on restart / not shared across multiple App Service instances; upgrade to Redis/Postgres counter if scaled horizontally).
 */
export function createLoginRateLimiter({
  windowMs = 5 * 60 * 1000,
  maxAttempts = 20,
  maxTrackedKeys = 2000,
} = {}) {
  const hits = new Map();

  function pruneStale(now) {
    for (const [k, timestamps] of hits) {
      const fresh = timestamps.filter((ts) => now - ts < windowMs);
      if (fresh.length === 0) {
        hits.delete(k);
      } else {
        hits.set(k, fresh);
      }
    }
  }

  return function checkRateLimit(key) {
    const now = Date.now();
    if (hits.size > maxTrackedKeys) {
      pruneStale(now);
    }
    const recent = (hits.get(key) || []).filter((ts) => now - ts < windowMs);
    if (recent.length >= maxAttempts) {
      hits.set(key, recent);
      return {
        allowed: false,
        retryAfterSeconds: Math.ceil((windowMs - (now - recent[0])) / 1000),
      };
    }
    recent.push(now);
    hits.set(key, recent);
    return { allowed: true, retryAfterSeconds: 0 };
  };
}
