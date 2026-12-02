export const VALID_OPTIONS = new Set(["A", "B", "C", "D"]);

export function formatStudentSession(user, category) {
  return {
    id: user.id,
    studentId: user.studentId,
    name: user.name,
    role: user.role,
    categoryId: category.id,
    courseName: category.name,
    questionCount: category.questionCount,
    durationMinutes: category.durationMinutes,
    isTrial: user.role === "admin",
  };
}

export function computeAttemptTiming(attempt, category) {
  const totalDurationSec = category.durationMinutes * 60;
  const startMs = Date.parse(attempt.startedAt);
  const endMs = attempt.submittedAt
    ? Date.parse(attempt.submittedAt)
    : Date.now();
  const elapsedSeconds = Math.max(0, Math.floor((endMs - startMs) / 1000));
  const remainingSeconds = Math.max(0, totalDurationSec - elapsedSeconds);
  return { elapsedSeconds, remainingSeconds };
}

export function isAttemptExpired(attempt, category, graceMs = 0) {
  const startMs = Date.parse(attempt.startedAt);
  if (!Number.isFinite(startMs)) return false;
  const deadlineMs = startMs + category.durationMinutes * 60_000 + graceMs;
  return Date.now() > deadlineMs;
}

export function sanitizeAnswers(rawAnswers, allowedIds) {
  const clean = {};
  if (!rawAnswers || typeof rawAnswers !== "object") return clean;
  const allowed = new Set(allowedIds);
  for (const [qId, opt] of Object.entries(rawAnswers)) {
    if (allowed.has(qId) && VALID_OPTIONS.has(opt)) {
      clean[qId] = opt;
    }
  }
  return clean;
}

export function sanitizeMarkedIds(rawMarked, allowedIds) {
  if (!Array.isArray(rawMarked)) return [];
  const allowed = new Set(allowedIds);
  return [...new Set(rawMarked.filter((id) => allowed.has(id)))];
}

export function formatExamResult(attempt, user, category, orderedQuestions) {
  const { elapsedSeconds } = computeAttemptTiming(attempt, category);
  const answers = attempt.answers || {};
  const attemptedCount = orderedQuestions.reduce(
    (acc, q) => (answers[q.id] ? acc + 1 : acc),
    0
  );
  const incorrectCount = Math.max(0, attemptedCount - attempt.correctCount);
  return {
    student: formatStudentSession(user, category),
    questions: orderedQuestions,
    answers,
    correctCount: attempt.correctCount,
    incorrectCount,
    attemptedCount,
    totalQuestions: attempt.totalQuestions,
    percentage: attempt.percentage,
    gradeLabel: attempt.gradeLabel,
    submittedAt: attempt.submittedAt,
    elapsedSeconds,
  };
}

/**
 * Resolve locked submitted result if a non-admin student already finished their attempt.
 */
export async function resolveLockedResult(store, user, category) {
  if (user.role === "admin" || user.allowReattempt) return null;
  const submitted = await store.getLatestSubmittedForUser(user.id);
  if (!submitted) return null;
  const ordered = await store.getQuestionsByIds(submitted.questionOrder);
  return formatExamResult(submitted, user, category, ordered);
}

