import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  formatTimeMMSS,
  getGradeLabel,
  gradeExam,
  pickRandomQuestions,
} from "../src/lib/examEngine.ts";
import type { ExamQuestion, OptionKey } from "../src/types/exam.ts";

const seedData = JSON.parse(
  fs.readFileSync(
    path.resolve(import.meta.dirname, "../server/seedData.json"),
    "utf8"
  )
);

const graphicPool = seedData.questions.graphic as ExamQuestion[];
const codingPool = seedData.questions.coding as ExamQuestion[];

// Verify category pools and random sampling counts
assert.equal(graphicPool.length, 50);
assert.equal(codingPool.length, 50);

const graphicDraw1 = pickRandomQuestions(
  graphicPool,
  seedData.categories.graphic.questionCount
);
const graphicDraw2 = pickRandomQuestions(
  graphicPool,
  seedData.categories.graphic.questionCount
);
assert.equal(graphicDraw1.length, 25);
assert.equal(new Set(graphicDraw1.map((q) => q.id)).size, 25);
assert.notDeepEqual(
  graphicDraw1.map((q) => q.id),
  graphicDraw2.map((q) => q.id),
  "Two random Graphic draws should not produce identical question order"
);

const codingDraw = pickRandomQuestions(
  codingPool,
  seedData.categories.coding.questionCount
);
assert.equal(codingDraw.length, 50);
assert.equal(new Set(codingDraw.map((q) => q.id)).size, 50);

// Verify bilingual fields & options exist on every question
for (const q of [...graphicPool, ...codingPool]) {
  assert.ok(q.questionEn.length > 0);
  assert.ok(q.questionHi.length > 0);
  assert.ok(q.correctOption && ["A", "B", "C", "D"].includes(q.correctOption));
  for (const key of ["A", "B", "C", "D"] as OptionKey[]) {
    assert.ok(q.options[key].length > 0);
  }
}

// Verify grading and 5 certificate grade tiers
assert.equal(getGradeLabel(95), "Excellent");
assert.equal(getGradeLabel(90), "Excellent");
assert.equal(getGradeLabel(89), "Very Good");
assert.equal(getGradeLabel(75), "Very Good");
assert.equal(getGradeLabel(60), "Well Good");
assert.equal(getGradeLabel(40), "Good");
assert.equal(getGradeLabel(39), "Poor");

const sampleAnswers: Record<string, OptionKey> = {};
graphicDraw1.forEach((q, idx) => {
  if (idx < 20) {
    sampleAnswers[q.id] = q.correctOption!;
  } else {
    const wrong = (["A", "B", "C", "D"] as OptionKey[]).find(
      (k) => k !== q.correctOption
    )!;
    sampleAnswers[q.id] = wrong;
  }
});

const graded = gradeExam(graphicDraw1, sampleAnswers);
assert.equal(graded.correctCount, 20);
assert.equal(graded.incorrectCount, 5);
assert.equal(graded.totalQuestions, 25);
assert.equal(graded.percentage, 80);
assert.equal(graded.gradeLabel, "Very Good");

// Verify timer formatting
assert.equal(formatTimeMMSS(1800), "30:00");
assert.equal(formatTimeMMSS(0), "00:00");
assert.equal(formatTimeMMSS(-12), "00:00");

console.log("All examEngine & seedData checks passed.");
