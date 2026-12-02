import express from "express";
import { gradeExam, pickRandomQuestions } from "../examLogic.js";
import { stripAnswerKey } from "../security.js";
import {
  computeAttemptTiming,
  formatExamResult,
  formatStudentSession,
  isAttemptExpired,
  resolveLockedResult,
  sanitizeAnswers,
  sanitizeMarkedIds,
} from "../utils/examFormatters.js";

const PROGRESS_GRACE_MS = 5_000;
const SUBMIT_GRACE_MS = 15_000;

export function createExamRouter({ store, requireAuth }) {
  const router = express.Router();
  router.use(requireAuth);

  router.get("/info", async (req, res, next) => {
    try {
      const user = req.user;
      const category = await store.getCategoryById(user.categoryId || "graphic");
      if (!category) {
        return res.status(400).json({ error: "Invalid student category" });
      }

      const active = await store.getActiveAttemptForUser(user.id);
      const lockedResult = await resolveLockedResult(store, user, category);
      const status = lockedResult
        ? "submitted"
        : active
          ? "in_progress"
          : "not_started";

      return res.json({
        student: formatStudentSession(user, category),
        status,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post("/start", async (req, res, next) => {
    try {
      const user = req.user;
      const category = await store.getCategoryById(user.categoryId || "graphic");
      if (!category) {
        return res.status(400).json({ error: "Invalid student category" });
      }

      const lockedResult = await resolveLockedResult(store, user, category);
      if (lockedResult) {
        return res.status(409).json({
          error: "Exam already submitted.",
          lockedResult,
        });
      }

      if (user.allowReattempt || user.role === "admin") {
        const existingActive = await store.getActiveAttemptForUser(user.id);
        if (!existingActive || req.body?.fresh) {
          await store.archiveUserAttempts(user.id);
          if (user.role !== "admin" && user.allowReattempt) {
            await store.consumeReattemptFlag(user.id);
          }
        }
      }

      let attempt = await store.getActiveAttemptForUser(user.id);
      let orderedQuestions;

      if (attempt) {
        orderedQuestions = await store.getQuestionsByIds(attempt.questionOrder);
      } else {
        const pool = await store.getQuestionsByCategory(category.id);
        orderedQuestions = pickRandomQuestions(pool, category.questionCount);
        try {
          attempt = await store.createAttempt({
            userId: user.id,
            categoryId: category.id,
            questionOrder: orderedQuestions.map((q) => q.id),
            totalQuestions: orderedQuestions.length,
            isTrial: user.role === "admin",
          });
        } catch (err) {
          if (err?.code !== "23505") throw err;
          attempt = await store.getActiveAttemptForUser(user.id);
          if (!attempt) throw err;
          orderedQuestions = await store.getQuestionsByIds(attempt.questionOrder);
        }
      }

      const timing = computeAttemptTiming(attempt, category);
      return res.json({
        attemptId: attempt.id,
        questions: orderedQuestions.map(stripAnswerKey),
        answers: attempt.answers,
        markedIds: attempt.markedIds,
        remainingSeconds: timing.remainingSeconds,
        elapsedSeconds: timing.elapsedSeconds,
      });
    } catch (err) {
      next(err);
    }
  });

  router.patch("/progress", async (req, res, next) => {
    try {
      const attempt = await store.getActiveAttemptForUser(req.user.id);
      if (!attempt) {
        return res.status(404).json({ error: "No active exam attempt found" });
      }

      const category = await store.getCategoryById(attempt.categoryId);
      if (
        req.user.role !== "admin" &&
        category &&
        isAttemptExpired(attempt, category, PROGRESS_GRACE_MS)
      ) {
        return res.status(409).json({ error: "Exam time has expired." });
      }

      const nextAnswers =
        req.body?.answers !== undefined
          ? sanitizeAnswers(req.body.answers, attempt.questionOrder)
          : attempt.answers;
      const nextMarked =
        req.body?.markedIds !== undefined
          ? sanitizeMarkedIds(req.body.markedIds, attempt.questionOrder)
          : attempt.markedIds;

      const updated = await store.updateAttemptProgress({
        attemptId: attempt.id,
        userId: req.user.id,
        answers: nextAnswers,
        markedIds: nextMarked,
      });

      if (!updated) {
        return res.status(409).json({ error: "Attempt already submitted" });
      }

      return res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  router.post("/submit", async (req, res, next) => {
    try {
      const user = req.user;
      const attempt = await store.getActiveAttemptForUser(user.id);
      if (!attempt) {
        return res.status(409).json({ error: "No active exam to submit" });
      }

      const category = await store.getCategoryById(attempt.categoryId);
      const pastGrace =
        user.role !== "admin" &&
        category &&
        isAttemptExpired(attempt, category, SUBMIT_GRACE_MS);
      const pastDeadline =
        Boolean(category && isAttemptExpired(attempt, category, 0));
      const isAutoTimeout =
        Boolean(req.body?.autoSubmit) &&
        (user.role === "admin" ||
          Boolean(category && isAttemptExpired(attempt, category, -3000)));
      const allowPartial = pastDeadline || isAutoTimeout;

      // After server grace window, ignore late payload modifications and grade saved answers only.
      const finalAnswers = sanitizeAnswers(
        pastGrace ? attempt.answers : (req.body?.answers ?? attempt.answers),
        attempt.questionOrder
      );

      if (!allowPartial && Object.keys(finalAnswers).length < attempt.totalQuestions) {
        return res.status(400).json({
          error: `Attempt all ${attempt.totalQuestions} questions before submitting.`,
        });
      }

      const orderedQuestions = await store.getQuestionsByIds(
        attempt.questionOrder
      );
      const graded = gradeExam(orderedQuestions, finalAnswers);

      const submitted = await store.submitAttempt({
        attemptId: attempt.id,
        userId: user.id,
        answers: finalAnswers,
        correctCount: graded.correctCount,
        totalQuestions: graded.totalQuestions,
        percentage: graded.percentage,
        gradeLabel: graded.gradeLabel,
      });

      if (!submitted) {
        return res.status(409).json({ error: "Attempt already submitted" });
      }

      const resolvedCategory =
        category || (await store.getCategoryById(submitted.categoryId));
      return res.json({
        result: formatExamResult(
          submitted,
          user,
          resolvedCategory,
          orderedQuestions
        ),
      });
    } catch (err) {
      next(err);
    }
  });

  router.get("/result", async (req, res, next) => {
    try {
      const user = req.user;
      const submitted = await store.getLatestSubmittedForUser(user.id);
      if (!submitted) {
        return res.status(404).json({ error: "No submitted exam result found" });
      }
      const category = await store.getCategoryById(submitted.categoryId);
      const orderedQuestions = await store.getQuestionsByIds(
        submitted.questionOrder
      );
      return res.json({
        result: formatExamResult(submitted, user, category, orderedQuestions),
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

