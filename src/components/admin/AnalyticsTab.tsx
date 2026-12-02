import * as React from "react";
import {
  Award,
  BookOpen,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react";
import { motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { downloadStudentCertificate } from "@/lib/certificate";
import { downloadXlsx } from "@/lib/excelExport";
import type { AdminOverview, AdminResultRecord, CategoryId } from "@/types/exam";
import { cn } from "@/lib/utils";

interface AnalyticsTabProps {
  overview: AdminOverview;
}

function ScoreLineChart({ results }: { results: AdminResultRecord[] }) {
  const ordered = React.useMemo(
    () =>
      [...results]
        .sort(
          (a, b) =>
            Date.parse(a.submittedAt || "") - Date.parse(b.submittedAt || "")
        )
        .slice(-20),
    [results]
  );

  if (ordered.length === 0) {
    return (
      <div className="flex h-52 items-center justify-center rounded-xl border border-dashed border-border/80 text-sm text-muted-foreground">
        No student exam submissions yet — line graph will appear once students submit.
      </div>
    );
  }

  const width = 640;
  const height = 210;
  const padX = 34;
  const padY = 24;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const points = ordered.map((r, i) => {
    const x =
      ordered.length === 1
        ? padX + innerW / 2
        : padX + (i / (ordered.length - 1)) * innerW;
    const y = padY + innerH - (Math.max(0, Math.min(100, r.percentage)) / 100) * innerH;
    return { x, y, r };
  });

  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(" ");
  const areaPath =
    points.length > 0
      ? `M ${points[0].x} ${padY + innerH} L ${points
          .map((p) => `${p.x} ${p.y}`)
          .join(" L ")} L ${points[points.length - 1].x} ${padY + innerH} Z`
      : "";

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-56 w-full min-w-[420px]">
        <defs>
          <linearGradient id="scoreLineArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Horizontal gridlines (0, 25, 50, 75, 100%) */}
        {[0, 25, 50, 75, 100].map((pct) => {
          const y = padY + innerH - (pct / 100) * innerH;
          return (
            <g key={pct}>
              <line
                x1={padX}
                y1={y}
                x2={width - padX}
                y2={y}
                stroke="currentColor"
                strokeOpacity="0.1"
                strokeDasharray="3 4"
              />
              <text
                x={6}
                y={y + 3}
                fontSize="10"
                fill="currentColor"
                fillOpacity="0.45"
                className="font-mono"
              >
                {pct}%
              </text>
            </g>
          );
        })}

        {areaPath && <path d={areaPath} fill="url(#scoreLineArea)" />}

        {points.length > 1 && (
          <motion.polyline
            fill="none"
            stroke="#3b82f6"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polylinePoints}
            initial={{ pathLength: 0, opacity: 0.4 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
          />
        )}

        {points.map((p, idx) => (
          <g key={p.r.id || idx}>
            <circle
              cx={p.x}
              cy={p.y}
              r="4.5"
              fill="#3b82f6"
              stroke="var(--card)"
              strokeWidth="2"
            />
            <title>
              {p.r.studentName} ({p.r.studentId}): {p.r.percentage}% ({p.r.gradeLabel})
            </title>
          </g>
        ))}
      </svg>
    </div>
  );
}

export function AnalyticsTab({ overview }: AnalyticsTabProps) {
  const { students, results, categories } = overview;

  const totalUsers = students.length;
  const attemptedStudentIds = new Set(results.map((r) => r.userId));
  const attemptedCount = students.filter(
    (s) => attemptedStudentIds.has(s.id) || s.result?.status === "submitted"
  ).length;
  const notAttemptedCount = Math.max(0, totalUsers - attemptedCount);

  const avgScore =
    results.length > 0
      ? Math.round(
          results.reduce((acc, r) => acc + r.percentage, 0) / results.length
        )
      : 0;

  const sortedByScore = [...results].sort((a, b) => b.percentage - a.percentage);
  const topScorer = sortedByScore[0] || null;
  const leastScorer =
    sortedByScore.length > 0 ? sortedByScore[sortedByScore.length - 1] : null;

  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  const handleExportStudentsExcel = () => {
    const sorted = [...students].sort((a, b) => {
      const groupDiff =
        (a.categoryId === "coding" ? 0 : 1) -
        (b.categoryId === "coding" ? 0 : 1);
      return groupDiff !== 0 ? groupDiff : a.name.localeCompare(b.name);
    });
    const rows: Array<Array<string | number>> = [
      [
        "S.No",
        "Name",
        "Examinee ID",
        "Password",
        "Examinee Signature",
        "Invigilator Signature",
      ],
      ...sorted.map((s, idx) => [idx + 1, s.name, s.studentId, "exam@123", "", ""]),
    ];
    downloadXlsx(
      "NIIT_Students_Sheet.xlsx",
      "Students",
      rows,
      [8, 26, 18, 14, 24, 24]
    );
  };

  const handleExportResultsExcel = () => {
    const rows: Array<Array<string | number>> = [
      [
        "Student ID",
        "Name",
        "Course",
        "Correct",
        "Total Questions",
        "Score (%)",
        "Grade",
        "Submitted At",
      ],
      ...results.map((r) => [
        r.studentId,
        r.studentName,
        categoryMap.get(r.categoryId as CategoryId)?.shortName || r.categoryId,
        r.correctCount,
        r.totalQuestions,
        r.percentage,
        r.gradeLabel,
        r.submittedAt ? new Date(r.submittedAt).toLocaleString("en-IN") : "",
      ]),
    ];
    downloadXlsx(
      "NIIT_Exam_Results.xlsx",
      "Results",
      rows,
      [16, 24, 22, 10, 16, 12, 14, 24]
    );
  };

  const courseStats = categories.map((cat) => {
    const enrolled = students.filter((s) => s.categoryId === cat.id);
    const catResults = results.filter((r) => r.categoryId === cat.id);
    const catAvg =
      catResults.length > 0
        ? Math.round(
            catResults.reduce((acc, r) => acc + r.percentage, 0) /
              catResults.length
          )
        : 0;
    return {
      ...cat,
      enrolledCount: enrolled.length,
      attemptedCount: catResults.length,
      avgScore: catAvg,
    };
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
            Exam Analytics
          </h1>
          <p className="text-sm text-muted-foreground">
            Live student participation, score trends, and course performance.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={handleExportStudentsExcel}
            disabled={students.length === 0}
          >
            <Download className="h-4 w-4" />
            Export Students (.xlsx)
          </Button>
          <Button
            type="button"
            onClick={handleExportResultsExcel}
            disabled={results.length === 0}
            className="bg-blue-600 text-white hover:bg-blue-500"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Export Results (.xlsx)
          </Button>
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="rounded-xl">
          <CardContent className="pt-5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Total Students</span>
              <Users className="h-4 w-4 text-blue-500" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold">{totalUsers}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              <span className="text-emerald-400">{attemptedCount} attempted</span>{" "}
              · {notAttemptedCount} pending
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-xl">
          <CardContent className="pt-5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Average Score</span>
              <Award className="h-4 w-4 text-sky-400" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold">{avgScore}%</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Across {results.length} submitted exam{results.length === 1 ? "" : "s"}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-xl">
          <CardContent className="pt-5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Top Scorer</span>
              <TrendingUp className="h-4 w-4 text-emerald-400" />
            </div>
            {topScorer ? (
              <>
                <p className="mt-2 truncate text-lg font-bold text-foreground">
                  {topScorer.studentName}{" "}
                  <span className="font-mono text-emerald-400">
                    ({topScorer.percentage}%)
                  </span>
                </p>
                <p className="mt-1 truncate font-mono text-xs text-muted-foreground">
                  {topScorer.studentId} · {topScorer.gradeLabel}
                </p>
              </>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">No attempts yet</p>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-xl">
          <CardContent className="pt-5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Least Scorer</span>
              <TrendingDown className="h-4 w-4 text-destructive" />
            </div>
            {leastScorer ? (
              <>
                <p className="mt-2 truncate text-lg font-bold text-foreground">
                  {leastScorer.studentName}{" "}
                  <span className="font-mono text-destructive">
                    ({leastScorer.percentage}%)
                  </span>
                </p>
                <p className="mt-1 truncate font-mono text-xs text-muted-foreground">
                  {leastScorer.studentId} · {leastScorer.gradeLabel}
                </p>
              </>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">No attempts yet</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Line Graph + Course Breakdown */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="rounded-2xl lg:col-span-7">
          <CardHeader className="border-b border-border/70 pb-4">
            <CardTitle className="text-base sm:text-lg">
              Score Trend Graph
            </CardTitle>
            <CardDescription>
              Percentage scores across submitted attempts (hover points for details).
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-5">
            <ScoreLineChart results={results} />
          </CardContent>
        </Card>

        <Card className="rounded-2xl lg:col-span-5">
          <CardHeader className="border-b border-border/70 pb-4">
            <CardTitle className="text-base sm:text-lg">
              Course Breakdown
            </CardTitle>
            <CardDescription>
              Enrollment, attempts, and average score by course.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-5">
            {courseStats.map((cat) => {
              const attemptRate =
                cat.enrolledCount > 0
                  ? Math.round((cat.attemptedCount / cat.enrolledCount) * 100)
                  : 0;
              return (
                <div
                  key={cat.id}
                  className="space-y-2 rounded-xl border border-border/80 bg-background/50 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <BookOpen className="h-4 w-4 shrink-0 text-blue-500" />
                      <span className="text-sm font-semibold">{cat.shortName}</span>
                    </div>
                    <span className="font-mono text-xs text-blue-400">
                      Avg: {cat.avgScore}%
                    </span>
                  </div>

                  <div className="flex justify-between font-mono text-xs text-muted-foreground">
                    <span>Enrolled: {cat.enrolledCount}</span>
                    <span>Attempted: {cat.attemptedCount}</span>
                    <span>Pending: {Math.max(0, cat.enrolledCount - cat.attemptedCount)}</span>
                  </div>

                  <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${attemptRate}%` }}
                      transition={{ duration: 0.7, ease: "easeOut" }}
                      className="h-full rounded-full bg-blue-500"
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Recent Submissions Table */}
      <Card className="rounded-2xl">
        <CardHeader className="border-b border-border/70 pb-4">
          <CardTitle className="text-base sm:text-lg">
            Submitted Exam Results
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          {results.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No exam submissions recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border/70 text-xs text-muted-foreground">
                    <th className="pb-2.5 pr-4 font-medium">Student ID</th>
                    <th className="pb-2.5 pr-4 font-medium">Name</th>
                    <th className="pb-2.5 pr-4 font-medium">Course</th>
                    <th className="pb-2.5 pr-4 font-medium">Correct</th>
                    <th className="pb-2.5 pr-4 font-medium">Score</th>
                    <th className="pb-2.5 pr-4 font-medium">Grade</th>
                    <th className="pb-2.5 text-right font-medium">Certificate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {results.map((r) => (
                    <tr key={r.id}>
                      <td className="py-3 pr-4 font-mono text-xs text-blue-400">
                        {r.studentId}
                      </td>
                      <td className="py-3 pr-4 font-medium">{r.studentName}</td>
                      <td className="py-3 pr-4 text-xs text-muted-foreground">
                        {categoryMap.get(r.categoryId as CategoryId)?.shortName ||
                          r.categoryId}
                      </td>
                      <td className="py-3 pr-4 font-mono text-xs">
                        {r.correctCount} / {r.totalQuestions}
                      </td>
                      <td className="py-3 pr-4 font-mono font-semibold">
                        {r.percentage}%
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium",
                            r.percentage >= 60
                              ? "border-emerald-500/35 bg-emerald-500/12 text-emerald-400"
                              : "border-amber-500/35 bg-amber-500/12 text-amber-400"
                          )}
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          {r.gradeLabel}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            downloadStudentCertificate({
                              studentName: r.studentName,
                              studentId: r.studentId,
                              courseName:
                                categoryMap.get(r.categoryId as CategoryId)?.name ||
                                r.categoryId,
                              gradeLabel: r.gradeLabel,
                              submittedAt: r.submittedAt,
                            })
                          }
                          className="h-8 gap-1.5 text-xs text-blue-400 hover:bg-blue-500/15"
                        >
                          <Award className="h-3.5 w-3.5" />
                          PDF
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

