import * as React from "react";
import {
  ArrowRight,
  BookOpen,
  Clock,
  Code2,
  FileQuestion,
  IdCard,
  LogOut,
  Palette,
  Sparkles,
  User,
} from "lucide-react";
import { motion } from "motion/react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { StudentSession } from "@/types/exam";

interface PreExamScreenProps {
  student: StudentSession;
  onStartExam: () => void;
  onLogout: () => void;
}

export function PreExamScreen({
  student,
  onStartExam,
  onLogout,
}: PreExamScreenProps) {
  const [startHovered, setStartHovered] = React.useState(false);

  const isGraphic = student.categoryId === "graphic";
  const CourseIcon = isGraphic ? Palette : Code2;

  return (
    <main className="flex h-[calc(100vh-4.25rem)] w-full items-center justify-center overflow-hidden px-4 py-3">
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-xl"
      >
        <Card className="w-full rounded-2xl">
          <CardHeader className="border-b border-border/70 px-6 py-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle className="text-xl font-semibold tracking-tight sm:text-2xl">
                    Welcome, {student.name}
                  </CardTitle>
                  <motion.span
                    animate={{ rotate: [0, 12, -8, 0] }}
                    transition={{ delay: 0.35, duration: 0.6 }}
                    className="inline-flex text-blue-400"
                  >
                    <Sparkles className="h-4 w-4" />
                  </motion.span>
                </div>
                <CardDescription className="mt-1 text-xs sm:text-sm">
                  Student Details — confirm your details before starting.
                </CardDescription>
              </div>
              {student.isTrial && (
                <span className="shrink-0 rounded-full border border-blue-500/35 bg-blue-500/10 px-2.5 py-0.5 text-[11px] font-medium text-blue-400">
                  Trial
                </span>
              )}
            </div>
          </CardHeader>

          <CardContent className="space-y-2.5 px-6 py-4">
            {/* 1. Name & Student ID */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="rounded-lg border border-border/80 bg-background/60 px-3.5 py-2.5">
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <User className="h-3.5 w-3.5 text-blue-500" />
                  <span>Student Name</span>
                </div>
                <p className="mt-1 truncate text-sm font-semibold text-foreground">
                  {student.name}
                </p>
              </div>

              <div className="rounded-lg border border-border/80 bg-background/60 px-3.5 py-2.5">
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <IdCard className="h-3.5 w-3.5 text-sky-400" />
                  <span>Student ID</span>
                </div>
                <p className="mt-1 font-mono text-sm font-semibold text-foreground">
                  {student.studentId}
                </p>
              </div>
            </div>

            {/* 2. Course (Badge matched to blue + glass theme) */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-border/80 bg-background/60 px-3.5 py-2.5">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground sm:text-sm">
                <BookOpen className="h-4 w-4 text-blue-500" />
                <span>Course</span>
              </div>

              <motion.div
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                whileHover={{ scale: 1.025 }}
                transition={{ type: "spring", stiffness: 450, damping: 24 }}
                className="inline-flex items-center gap-2 rounded-full border border-blue-500/35 bg-blue-500/12 px-3 py-1 text-xs font-semibold text-blue-600 shadow-sm dark:text-blue-400 sm:text-sm"
              >
                <CourseIcon className="h-3.5 w-3.5 shrink-0" />
                <span>{student.courseName}</span>
              </motion.div>
            </div>

            {/* 3. Time & Questions */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-lg border border-border/80 bg-background/60 px-3.5 py-2.5">
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <Clock className="h-3.5 w-3.5 text-blue-400" />
                  <span>Exam Time</span>
                </div>
                <p className="mt-1 font-mono text-sm font-semibold text-foreground">
                  {student.durationMinutes} Minutes
                </p>
              </div>

              <div className="rounded-lg border border-border/80 bg-background/60 px-3.5 py-2.5">
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <FileQuestion className="h-3.5 w-3.5 text-sky-400" />
                  <span>Questions</span>
                </div>
                <p className="mt-1 font-mono text-sm font-semibold text-foreground">
                  {student.questionCount} MCQs
                </p>
              </div>
            </div>

            {/* Compact Rules */}
            <div className="rounded-xl border border-border/70 bg-muted/45 px-4 py-2.5 text-xs leading-relaxed text-muted-foreground">
              <p className="mb-1 font-semibold text-foreground">Exam Rules:</p>
              <ul className="list-disc space-y-0.5 pl-4">
                <li>
                  Questions appear in <strong>English &amp; Hindi</strong>;
                  options are in <strong>English</strong>.
                </li>
                <li>
                  Selecting an option advances automatically after{" "}
                  <strong>3 seconds</strong>.
                </li>
                <li>
                  <strong>Submit</strong> unlocks once all{" "}
                  {student.questionCount} questions are answered.
                </li>
              </ul>
            </div>
          </CardContent>

          <CardFooter className="flex flex-col-reverse gap-2 border-t border-border/60 px-6 py-3.5 sm:flex-row sm:justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={onLogout}
              className="w-full sm:w-auto"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </Button>
            <Button
              type="button"
              onClick={onStartExam}
              onMouseEnter={() => setStartHovered(true)}
              onMouseLeave={() => setStartHovered(false)}
              className="w-full sm:w-auto bg-blue-600 text-white hover:bg-blue-500 shadow-[0_6px_20px_-4px_rgba(59,130,246,0.5)]"
            >
              <span>Start Exam</span>
              <motion.span
                animate={{ x: startHovered ? 4 : 0 }}
                transition={{ type: "spring", stiffness: 500, damping: 24 }}
                className="inline-flex items-center"
              >
                <ArrowRight className="h-4 w-4" />
              </motion.span>
            </Button>
          </CardFooter>
        </Card>
      </motion.div>
    </main>
  );
}
