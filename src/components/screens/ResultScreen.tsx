import * as React from "react";
import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  LogOut,
  Percent,
  RotateCcw,
  User,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { downloadCertificatePdf } from "@/lib/certificate";
import { formatTimeMMSS } from "@/lib/examEngine";
import type { ExamResult, OptionKey } from "@/types/exam";
import { cn } from "@/lib/utils";

interface ResultScreenProps {
  result: ExamResult;
  onRetakeTrial?: () => void;
  onLogout: () => void;
}

const OPTION_KEYS: OptionKey[] = ["A", "B", "C", "D"];

/**
 * 180-degree Umbrella / Semi-Circle Gauge Graph matching the glassmorphic blue theme.
 */
function UmbrellaGauge({
  percentage,
  gradeLabel,
  correctCount,
  incorrectCount,
}: {
  percentage: number;
  gradeLabel: string;
  correctCount: number;
  incorrectCount: number;
}) {
  const radius = 84;
  const semiCircumference = Math.PI * radius;
  const filledLength = (Math.max(0, Math.min(100, percentage)) / 100) * semiCircumference;
  const total = correctCount + incorrectCount;
  const correctRatio = total > 0 ? (correctCount / total) * 100 : 0;

  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-border/80 bg-background/55 px-5 py-6">
      <div className="relative flex w-full max-w-[240px] flex-col items-center">
        <svg viewBox="0 0 210 122" className="w-full overflow-visible">
          <defs>
            <linearGradient
              id="umbrellaBlueGrad"
              x1="0%"
              y1="0%"
              x2="100%"
              y2="0%"
            >
              <stop offset="0%" stopColor="#2563eb" />
              <stop offset="55%" stopColor="#3b82f6" />
              <stop offset="100%" stopColor="#38bdf8" />
            </linearGradient>
          </defs>

          {/* Background umbrella track */}
          <path
            d="M 21 106 A 84 84 0 0 1 189 106"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.12"
            strokeWidth="14"
            strokeLinecap="round"
          />

          {/* Subtle inner guide arc */}
          <path
            d="M 38 106 A 67 67 0 0 1 172 106"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.06"
            strokeWidth="1.5"
            strokeDasharray="3 5"
          />

          {/* Animated theme-blue score arc */}
          <motion.path
            d="M 21 106 A 84 84 0 0 1 189 106"
            fill="none"
            stroke="url(#umbrellaBlueGrad)"
            strokeWidth="14"
            strokeLinecap="round"
            strokeDasharray={semiCircumference}
            initial={{ strokeDashoffset: semiCircumference }}
            animate={{ strokeDashoffset: semiCircumference - filledLength }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            style={{
              filter: "drop-shadow(0 0 10px rgba(59, 130, 246, 0.38))",
            }}
          />
        </svg>

        {/* Score readout nested under the umbrella arc */}
        <div className="-mt-12 flex flex-col items-center text-center">
          <motion.span
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.2, duration: 0.35 }}
            className="font-mono text-3xl font-bold tracking-tight text-foreground"
          >
            {percentage}%
          </motion.span>
          <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-blue-500/35 bg-blue-500/12 px-2.5 py-0.5 text-xs font-semibold text-blue-500 dark:text-blue-400">
            <Award className="h-3 w-3" />
            {gradeLabel}
          </span>
        </div>
      </div>

      {/* Slim proportion bar below gauge */}
      <div className="mt-5 w-full max-w-[230px] space-y-1.5">
        <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-secondary">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${correctRatio}%` }}
            transition={{ duration: 0.75, ease: "easeOut" }}
            className="h-full bg-blue-500"
          />
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${100 - correctRatio}%` }}
            transition={{ duration: 0.75, ease: "easeOut", delay: 0.1 }}
            className="h-full bg-destructive/75"
          />
        </div>
        <div className="flex justify-between font-mono text-[11px] text-muted-foreground">
          <span className="text-blue-500 dark:text-blue-400">
            Correct: {correctCount}
          </span>
          <span className="text-destructive">Incorrect: {incorrectCount}</span>
        </div>
      </div>
    </div>
  );
}

export function ResultScreen({
  result,
  onRetakeTrial,
  onLogout,
}: ResultScreenProps) {
  const firstWrongIndex = React.useMemo(
    () =>
      result.questions.findIndex(
        (q) =>
          Boolean(result.answers[q.id]) &&
          result.answers[q.id] !== q.correctOption
      ),
    [result]
  );

  const [selectedIndex, setSelectedIndex] = React.useState<number>(
    firstWrongIndex !== -1 ? firstWrongIndex : 0
  );

  const inspectedQuestion = result.questions[selectedIndex];
  const studentAnswer = result.answers[inspectedQuestion.id];
  const isInspectedAttempted = Boolean(studentAnswer);
  const isInspectedCorrect =
    isInspectedAttempted && studentAnswer === inspectedQuestion.correctOption;

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 pb-12 sm:px-6">
      {/* Unified Top Section: Exam Result */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      >
        <Card className="rounded-2xl">
          <CardHeader className="flex flex-col gap-3 border-b border-border/70 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-xl font-semibold tracking-tight sm:text-2xl">
                Exam Result
              </CardTitle>
              <CardDescription className="mt-0.5">
                Performance summary, score breakdown, and certificate download.
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                onClick={() => downloadCertificatePdf(result)}
                className="bg-blue-600 text-white hover:bg-blue-500 shadow-[0_6px_20px_-4px_rgba(59,130,246,0.5)]"
              >
                <Download className="h-4 w-4" />
                Download Certificate
              </Button>

              {onRetakeTrial && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={onRetakeTrial}
                >
                  <RotateCcw className="h-4 w-4" />
                  New Trial
                </Button>
              )}

              <Button type="button" variant="outline" onClick={onLogout}>
                <LogOut className="h-4 w-4" />
                Exit
              </Button>
            </div>
          </CardHeader>

          <CardContent className="grid items-center gap-6 pt-6 lg:grid-cols-12">
            {/* Umbrella Gauge Chart */}
            <div className="lg:col-span-5">
              <UmbrellaGauge
                percentage={result.percentage}
                gradeLabel={result.gradeLabel}
                correctCount={result.correctCount}
                incorrectCount={result.incorrectCount}
              />
            </div>

            {/* Structured Student & Score Details */}
            <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
              <div className="rounded-xl border border-border/80 bg-background/55 px-4 py-3">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <User className="h-3.5 w-3.5 text-blue-500" />
                  <span>Student Name</span>
                </div>
                <p className="mt-1 truncate text-sm font-semibold text-foreground sm:text-base">
                  {result.student.name}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                  ID: {result.student.studentId}
                </p>
              </div>

              <div className="rounded-xl border border-border/80 bg-background/55 px-4 py-3">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <BookOpen className="h-3.5 w-3.5 text-sky-400" />
                  <span>Course</span>
                </div>
                <p className="mt-1 text-sm font-semibold leading-snug text-foreground">
                  {result.student.courseName}
                </p>
              </div>

              <div className="rounded-xl border border-border/80 bg-background/55 px-4 py-3">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Percent className="h-3.5 w-3.5 text-blue-500" />
                  <span>Percentage</span>
                </div>
                <p className="mt-1 font-mono text-xl font-bold text-foreground">
                  {result.percentage}%
                </p>
              </div>

              <div className="rounded-xl border border-border/80 bg-background/55 px-4 py-3">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Award className="h-3.5 w-3.5 text-blue-400" />
                  <span>Grade</span>
                </div>
                <p className="mt-1 text-lg font-bold text-blue-500 dark:text-blue-400">
                  {result.gradeLabel}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2.5 sm:col-span-2">
                <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 px-3.5 py-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-emerald-500 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Correct</span>
                  </div>
                  <p className="mt-1 font-mono text-xl font-bold text-foreground">
                    {result.correctCount}
                  </p>
                </div>

                <div className="rounded-xl border border-destructive/25 bg-destructive/5 px-3.5 py-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-destructive">
                    <XCircle className="h-3.5 w-3.5" />
                    <span>Incorrect</span>
                  </div>
                  <p className="mt-1 font-mono text-xl font-bold text-foreground">
                    {result.incorrectCount}
                  </p>
                </div>

                <div className="rounded-xl border border-border/80 bg-background/55 px-3.5 py-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Clock className="h-3.5 w-3.5 text-blue-400" />
                    <span>Time Taken</span>
                  </div>
                  <p className="mt-1 font-mono text-xl font-bold text-foreground">
                    {formatTimeMMSS(result.elapsedSeconds)}
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Bottom Section: Question Navigation + Question Review */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="rounded-2xl lg:col-span-5">
          <CardHeader className="border-b border-border/70 pb-4">
            <CardTitle className="text-lg">Question Navigation</CardTitle>
            <CardDescription>
              Click any question box to view the question and correct answer.
            </CardDescription>
            <div className="flex gap-4 pt-2 text-xs">
              <span className="flex items-center gap-1.5 text-emerald-500 dark:text-emerald-400">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                Correct ({result.correctCount})
              </span>
              <span className="flex items-center gap-1.5 text-destructive">
                <span className="h-2.5 w-2.5 rounded-sm bg-destructive" />
                Incorrect ({result.incorrectCount})
              </span>
            </div>
          </CardHeader>

          <CardContent className="pt-4">
            <div className="grid grid-cols-5 gap-2 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-5">
              {result.questions.map((q, idx) => {
                const attempted = Boolean(result.answers[q.id]);
                const isCorrect =
                  attempted && result.answers[q.id] === q.correctOption;
                const isSelected = idx === selectedIndex;
                return (
                  <motion.button
                    key={q.id}
                    type="button"
                    whileHover={{ scale: 1.07 }}
                    whileTap={{ scale: 0.94 }}
                    onClick={() => setSelectedIndex(idx)}
                    className={cn(
                      "flex h-10 items-center justify-center rounded-lg border font-mono text-xs font-semibold transition-colors cursor-pointer",
                      !attempted
                        ? "border-border/70 bg-secondary/40 text-muted-foreground hover:bg-secondary/70"
                        : isCorrect
                          ? "border-emerald-500/35 bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20"
                          : "border-destructive/40 bg-destructive/12 text-destructive hover:bg-destructive/20",
                      isSelected &&
                        "ring-2 ring-blue-500 ring-offset-2 ring-offset-background"
                    )}
                  >
                    {idx + 1}
                  </motion.button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl lg:col-span-7">
          <CardHeader className="border-b border-border/70 pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-md border border-blue-500/35 bg-blue-500/10 px-2.5 py-1 font-mono text-xs font-semibold text-blue-500">
                Question {selectedIndex + 1} of {result.totalQuestions}
              </span>
              {!isInspectedAttempted ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary/60 px-3 py-0.5 text-xs font-medium text-muted-foreground">
                  Not Attempted
                </span>
              ) : isInspectedCorrect ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-0.5 text-xs font-medium text-emerald-500 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Correct
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-destructive/40 bg-destructive/15 px-3 py-0.5 text-xs font-medium text-destructive">
                  <XCircle className="h-3.5 w-3.5" />
                  Incorrect
                </span>
              )}
            </div>
          </CardHeader>

          <CardContent className="space-y-5 pt-5">
            <div className="space-y-2">
              <p className="text-base font-medium leading-relaxed text-foreground sm:text-lg">
                {inspectedQuestion.questionEn}
              </p>
              <p className="border-t border-border/60 pt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">
                {inspectedQuestion.questionHi}
              </p>
            </div>

            <div className="grid gap-2.5">
              {OPTION_KEYS.map((key) => {
                const isCorrectOpt = key === inspectedQuestion.correctOption;
                const isChosenOpt = key === studentAnswer;
                return (
                  <div
                    key={key}
                    className={cn(
                      "flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-sm",
                      isCorrectOpt
                        ? "border-emerald-500/45 bg-emerald-500/12 text-foreground"
                        : isChosenOpt
                          ? "border-destructive/45 bg-destructive/12 text-foreground"
                          : "border-border/70 bg-background/50 text-muted-foreground"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs font-bold">
                        {key}.
                      </span>
                      <span>{inspectedQuestion.options[key]}</span>
                    </div>
                    <div className="shrink-0 font-mono text-[11px] font-semibold">
                      {isCorrectOpt && (
                        <span className="text-emerald-500 dark:text-emerald-400">
                          Correct Answer
                        </span>
                      )}
                      {!isCorrectOpt && isChosenOpt && (
                        <span className="text-destructive">Your Choice</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
