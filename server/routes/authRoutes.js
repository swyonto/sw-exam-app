import express from "express";
import {
  createLoginRateLimiter,
  signSessionToken,
  stripAnswerKey,
  verifyPassword,
} from "../security.js";
import {
  clearSessionCookie,
  setSessionCookie,
} from "../middleware/auth.js";
import {
  computeAttemptTiming,
  formatStudentSession,
  resolveLockedResult,
} from "../utils/examFormatters.js";

export function createAuthRouter({
  store,
  sessionSecret,
  isProd,
  requireAuth,
}) {
  const router = express.Router();
  const checkAccountRate = createLoginRateLimiter({ maxAttempts: 10 });
  const checkIpRate = createLoginRateLimiter({ maxAttempts: 120 });

  router.post("/login", async (req, res, next) => {
    try {
      const clientIp = req.ip || "unknown";
      const ipRate = checkIpRate(clientIp);
      if (!ipRate.allowed) {
        return res.status(429).json({
          error: `Too many login attempts. Try again in ${ipRate.retryAfterSeconds}s.`,
        });
      }

      const studentId = String(req.body?.studentId || "").trim();
      const password = String(req.body?.password || "");
      if (!studentId || !password) {
        return res
          .status(400)
          .json({ error: "User ID and Password are required." });
      }

      const accountRate = checkAccountRate(`${clientIp}:${studentId.toLowerCase()}`);
      if (!accountRate.allowed) {
        return res.status(429).json({
          error: `Too many login attempts for this ID. Try again in ${accountRate.retryAfterSeconds}s.`,
        });
      }

      const user = await store.findUserByStudentId(studentId);
      if (!user || !verifyPassword(password, user.passwordHash)) {
        return res
          .status(401)
          .json({ error: "Invalid User ID or Password. Please try again." });
      }

      const category = await store.getCategoryById(user.categoryId || "graphic");
      if (!category) {
        return res
          .status(500)
          .json({ error: "Assigned course category not found." });
      }

      const token = signSessionToken(
        { userId: user.id, role: user.role },
        sessionSecret
      );
      setSessionCookie(res, token, isProd);

      const lockedResult = await resolveLockedResult(store, user, category);
      return res.json({
        user: formatStudentSession(user, category),
        lockedResult,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post("/logout", (_req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  router.get("/me", requireAuth, async (req, res, next) => {
    try {
      const user = req.user;
      const category = await store.getCategoryById(user.categoryId || "graphic");
      if (!category) {
        return res.status(500).json({ error: "Assigned course not found" });
      }

      const lockedResult = await resolveLockedResult(store, user, category);
      let activeAttempt = null;

      if (!lockedResult) {
        const active = await store.getActiveAttemptForUser(user.id);
        if (active) {
          const ordered = await store.getQuestionsByIds(active.questionOrder);
          const timing = computeAttemptTiming(active, category);
          activeAttempt = {
            attemptId: active.id,
            questions: ordered.map(stripAnswerKey),
            answers: active.answers,
            markedIds: active.markedIds,
            remainingSeconds: timing.remainingSeconds,
            elapsedSeconds: timing.elapsedSeconds,
          };
        }
      }

      return res.json({
        user: formatStudentSession(user, category),
        activeAttempt,
        lockedResult,
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

