import * as React from "react";
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lock,
  Send,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ExamQuestion, OptionKey } from "@/types/exam";
import { cn } from "@/lib/utils";

interface ExamRunnerScreenProps {
  courseName: string;
  questions: ExamQuestion[];
  currentIndex: number;
  answers: Record<string, OptionKey>;
  markedIds: string[];
  onChangeIndex: (index: number) => void;
  onSelectOption: (questionId: string, option: OptionKey) => void;
  onToggleMark: (questionId: string) => void;
  onSubmitExam: () => void;
}

const OPTION_KEYS: OptionKey[] = ["A", "B", "C", "D"];
const AUTO_ADVANCE_MS = 850;

export function ExamRunnerScreen({
  courseName,
  questions,
  currentIndex,
  answers,
  markedIds,
  onChangeIndex,
  onSelectOption,
  onToggleMark,
  onSubmitExam,
}: ExamRunnerScreenProps) {
  const [autoAdvancePending, setAutoAdvancePending] = React.useState(false);
  const [showMarkedModal, setShowMarkedModal] = React.useState(false);
  const [incompleteHint, setIncompleteHint] = React.useState<string | null>(
    null
  );
  const [submitShakeKey, setSubmitShakeKey] = React.useState(0);

  const timerRef = React.useRef<number | null>(null);
  const hintTimerRef = React.useRef<number | null>(null);

  const currentQuestion = questions[currentIndex];
  const totalQuestions = questions.length;
  const attemptCount = questions.reduce(
    (acc, q) => (answers[q.id] ? acc + 1 : acc),
    0
  );
  const remainingCount = totalQuestions - attemptCount;
  const allAttempted = attemptCount === totalQuestions && totalQuestions > 0;
  const isLastQuestion = currentIndex === totalQuestions - 1;
  const isMarked = markedIds.includes(currentQuestion.id);

  const markedIndices = React.useMemo(
    () =>
      questions
        .map((q, idx) => (markedIds.includes(q.id) ? idx : -1))
        .filter((idx) => idx !== -1),
    [questions, markedIds]
  );

  const clearAutoAdvance = React.useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setAutoAdvancePending(false);
  }, []);

  React.useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      if (hintTimerRef.current !== null) {
        window.clearTimeout(hintTimerRef.current);
      }
    };
  }, []);

  // Clear incomplete submit warning once all questions are attempted
  React.useEffect(() => {
    if (allAttempted) {
      setIncompleteHint(null);
    }
  }, [allAttempted]);

  const handleOptionClick = (opt: OptionKey) => {
    onSelectOption(currentQuestion.id, opt);

    // Do not reset an already-running 1.5s advance timer on repeated clicks so the page always switches
    if (!isLastQuestion && timerRef.current === null) {
      setAutoAdvancePending(true);
      const targetIndex = Math.min(totalQuestions - 1, currentIndex + 1);
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        setAutoAdvancePending(false);
        onChangeIndex(targetIndex);
      }, AUTO_ADVANCE_MS);
    }
  };

  const goToIndex = (nextIndex: number) => {
    clearAutoAdvance();
    onChangeIndex(nextIndex);
  };

  const handleAttemptSubmit = () => {
    if (!allAttempted) {
      setSubmitShakeKey((k) => k + 1);
      setIncompleteHint(
        `Complete ${remainingCount} more question${remainingCount === 1 ? "" : "s"} to unlock Submit`
      );
      if (hintTimerRef.current !== null) {
        window.clearTimeout(hintTimerRef.current);
      }
      hintTimerRef.current = window.setTimeout(() => {
        hintTimerRef.current = null;
        setIncompleteHint(null);
      }, 3200);
      return;
    }

    clearAutoAdvance();
    if (markedIndices.length > 0) {
      setShowMarkedModal(true);
      return;
    }
    onSubmitExam();
  };

  return (
    <main className="mx-auto flex min-h-[calc(100vh-4.75rem)] w-full max-w-6xl flex-col justify-between gap-6 px-4 pt-5 pb-12 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          Course: <strong className="text-foreground">{courseName}</strong>
        </span>
      </div>

      {/* Single Reusable Question Component */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentQuestion.id}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
          className="grid flex-1 items-start gap-6 lg:grid-cols-12"
        >
          <Card className="rounded-2xl shadow-xl lg:col-span-7">
            <CardHeader className="border-b border-border/70 pb-4">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-md border border-blue-500/35 bg-blue-500/10 px-2.5 py-1 font-mono text-xs font-semibold text-blue-500">
                  Question {currentIndex + 1} of {totalQuestions}
                </span>
                {isMarked && (
                  <motion.span
                    initial={{ scale: 0.7, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    title="Marked for review"
                    aria-label="Marked for review"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-amber-500/45 bg-amber-500/15 text-amber-400 shadow-sm"
                  >
                    <Bookmark className="h-3.5 w-3.5 fill-current" />
                  </motion.span>
                )}
              </div>
            </CardHeader>

            <CardContent className="space-y-6 pt-6">
              <p className="text-lg font-medium leading-relaxed text-foreground sm:text-xl">
                {currentQuestion.questionEn}
              </p>

              <div className="border-t border-border/70 pt-5">
                <p className="text-base leading-relaxed text-foreground/90 sm:text-lg">
                  {currentQuestion.questionHi}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Right Side: 4 English MCQ Options */}
          <div className="flex flex-col gap-3 lg:col-span-5">
            {OPTION_KEYS.map((key) => {
              const selected = answers[currentQuestion.id] === key;
              return (
                <motion.button
                  key={key}
                  type="button"
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.985 }}
                  transition={{ type: "spring", stiffness: 500, damping: 30 }}
                  onClick={() => handleOptionClick(key)}
                  className={cn(
                    "group flex w-full items-start gap-3.5 rounded-xl border p-4 text-left transition-colors cursor-pointer glass-panel",
                    selected
                      ? "border-blue-500 bg-blue-500/15 ring-1 ring-blue-500 shadow-[0_0_24px_-6px_rgba(59,130,246,0.45)]"
                      : "hover:border-blue-500/45 hover:bg-card/90"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-semibold transition-colors",
                      selected
                        ? "border-blue-500 bg-blue-600 text-white"
                        : "border-border bg-secondary/70 text-muted-foreground group-hover:border-blue-500/40 group-hover:text-blue-400"
                    )}
                  >
                    {key}
                  </span>
                  <span className="pt-0.5 text-sm font-medium leading-snug text-foreground sm:text-base">
                    {currentQuestion.options[key]}
                  </span>
                </motion.button>
              );
            })}

            {/* Bar-only ~0.85s progress indicator */}
            <AnimatePresence>
              {autoAdvancePending && !isLastQuestion && (
                <motion.div
                  key={`${currentQuestion.id}-progress`}
                  initial={{ opacity: 0, scaleY: 0.8 }}
                  animate={{ opacity: 1, scaleY: 1 }}
                  exit={{ opacity: 0 }}
                  className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-secondary/80"
                >
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: AUTO_ADVANCE_MS / 1000, ease: "linear" }}
                    className="h-full w-full origin-left rounded-full bg-blue-500"
                  />
                </motion.div>
              )}
            </AnimatePresence>

            {isLastQuestion && allAttempted && (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-1 flex items-center gap-2 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-400"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  All {totalQuestions} questions attempted. Submit is now
                  unlocked.
                </span>
              </motion.div>
            )}
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Bottom Controls Bar */}
      <footer className="sticky bottom-8 z-20 rounded-xl border glass-panel p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={currentIndex === 0}
              onClick={() => goToIndex(Math.max(0, currentIndex - 1))}
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Button>

            <Button
              type="button"
              variant="secondary"
              disabled={isLastQuestion}
              onClick={() =>
                goToIndex(Math.min(totalQuestions - 1, currentIndex + 1))
              }
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>

            <Button
              type="button"
              variant={isMarked ? "default" : "outline"}
              onClick={() => {
                clearAutoAdvance();
                onToggleMark(currentQuestion.id);
              }}
              className={cn(
                isMarked &&
                  "bg-amber-500 text-slate-950 hover:bg-amber-400 border-amber-400"
              )}
            >
              <Bookmark className={cn("h-4 w-4", isMarked && "fill-current")} />
              {isMarked ? "Marked" : "Mark"}
            </Button>
          </div>

          <div className="ml-auto flex items-center gap-3">
            <AnimatePresence>
              {incompleteHint && (
                <motion.span
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 8 }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 font-mono text-xs text-amber-400"
                >
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>{incompleteHint}</span>
                </motion.span>
              )}
            </AnimatePresence>

            <motion.div
              key={submitShakeKey}
              animate={
                submitShakeKey > 0 ? { x: [0, -5, 5, -4, 4, 0] } : undefined
              }
              transition={{ duration: 0.35 }}
            >
              <Button
                type="button"
                aria-disabled={!allAttempted}
                onClick={handleAttemptSubmit}
                className={cn(
                  "min-w-[140px]",
                  allAttempted
                    ? "bg-blue-600 text-white hover:bg-blue-500 shadow-[0_6px_20px_-4px_rgba(59,130,246,0.5)]"
                    : "border border-border bg-secondary/70 text-muted-foreground hover:bg-secondary/90 hover:text-foreground"
                )}
              >
                {allAttempted ? (
                  <>
                    <Send className="h-4 w-4" />
                    Submit Exam
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" />
                    Submit ({attemptCount}/{totalQuestions})
                  </>
                )}
              </Button>
            </motion.div>
          </div>
        </div>
      </footer>

      {/* Pre-Submit Marked Question Gate Modal */}
      {showMarkedModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <Card className="w-full max-w-md rounded-2xl shadow-2xl animate-in fade-in-0 zoom-in-95 duration-200">
            <CardHeader>
              <div className="flex items-center gap-2 text-amber-400">
                <AlertTriangle className="h-5 w-5" />
                <CardTitle className="text-lg">
                  Marked Questions Pending Review
                </CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                You marked{" "}
                <strong className="text-foreground">
                  {markedIndices.length}
                </strong>{" "}
                question(s) for review. Click a question number to review it
                before submitting:
              </p>

              <div className="flex flex-wrap gap-2">
                {markedIndices.map((idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setShowMarkedModal(false);
                      goToIndex(idx);
                    }}
                    className="rounded-md border border-amber-500/50 bg-amber-500/15 px-3 py-1.5 font-mono text-xs font-semibold text-amber-300 hover:bg-amber-500/25 cursor-pointer"
                  >
                    Q{idx + 1}
                  </button>
                ))}
              </div>

              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setShowMarkedModal(false);
                    goToIndex(markedIndices[0]);
                  }}
                >
                  Review First Marked
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    setShowMarkedModal(false);
                    onSubmitExam();
                  }}
                  className="bg-blue-600 text-white hover:bg-blue-500"
                >
                  Submit Final Exam
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </main>
  );
}
