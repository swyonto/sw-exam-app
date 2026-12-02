/**
 * Fisher-Yates shuffle returning `count` randomized items without mutating the source array.
 */
export function pickRandomQuestions(pool, count) {
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.min(count, copy.length));
}

export function getGradeLabel(percentage) {
  if (percentage >= 90) return "Excellent";
  if (percentage >= 75) return "Very Good";
  if (percentage >= 60) return "Well Good";
  if (percentage >= 40) return "Good";
  return "Poor";
}

export function gradeExam(questions, answers) {
  let correctCount = 0;
  let attemptedCount = 0;
  for (const q of questions) {
    if (answers[q.id]) {
      attemptedCount++;
      if (answers[q.id] === q.correctOption) {
        correctCount++;
      }
    }
  }
  const totalQuestions = questions.length;
  const incorrectCount = attemptedCount - correctCount;
  const percentage =
    attemptedCount === 0
      ? 0
      : Math.round((correctCount / attemptedCount) * 100);

  return {
    correctCount,
    incorrectCount,
    attemptedCount,
    totalQuestions,
    percentage,
    gradeLabel: getGradeLabel(percentage),
  };
}

