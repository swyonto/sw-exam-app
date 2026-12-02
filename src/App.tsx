import * as React from "react";
import { DotMatrixBackground } from "@/components/DotMatrixBackground";
import { TopBar } from "@/components/TopBar";
import { LoginScreen } from "@/components/screens/LoginScreen";
import { PreExamScreen } from "@/components/screens/PreExamScreen";
import { ExamRunnerScreen } from "@/components/screens/ExamRunnerScreen";
import { ResultScreen } from "@/components/screens/ResultScreen";
import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { api } from "@/lib/api";
import type {
  ExamQuestion,
  ExamResult,
  OptionKey,
  StudentSession,
} from "@/types/exam";

type ScreenStep = "login" | "pre-exam" | "exam" | "result" | "admin";
const THEME_STORAGE_KEY = "exam_portal_theme";

function isAdminPath(pathname = window.location.pathname): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

function navigatePath(targetPath: "/" | "/admin") {
  if (window.location.pathname !== targetPath) {
    window.history.pushState(null, "", targetPath);
  }
}

function getInitialTheme(): "dark" | "light" {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === "light"
      ? "light"
      : "dark";
  } catch {
    return "dark";
  }
}

export function App() {
  const [theme, setTheme] = React.useState<"dark" | "light">(getInitialTheme);
  const [step, setStep] = React.useState<ScreenStep>("login");
  const [adminRoute, setAdminRoute] = React.useState<boolean>(() => isAdminPath());
  const [booting, setBooting] = React.useState(true);
  const [loginError, setLoginError] = React.useState<string | null>(null);
  const [loginLoading, setLoginLoading] = React.useState(false);
  const [loginSuccess, setLoginSuccess] = React.useState(false);
  const [student, setStudent] = React.useState<StudentSession | null>(null);
  const loginTimerRef = React.useRef<number | null>(null);

  // Active exam state (answers & marked synced with server; correctOption omitted by server)
  const [examQuestions, setExamQuestions] = React.useState<ExamQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = React.useState(0);
  const [answers, setAnswers] = React.useState<Record<string, OptionKey>>({});
  const [markedIds, setMarkedIds] = React.useState<string[]>([]);
  const [remainingSeconds, setRemainingSeconds] = React.useState(30 * 60);
  const [elapsedSeconds, setElapsedSeconds] = React.useState(0);
  const [activeResult, setActiveResult] = React.useState<ExamResult | null>(
    null
  );
  const answersRef = React.useRef<Record<string, OptionKey>>({});
  const markedIdsRef = React.useRef<string[]>([]);
  const progressTimerRef = React.useRef<number | null>(null);
  const deadlineMsRef = React.useRef<number>(0);
  const elapsedOffsetRef = React.useRef<number>(0);
  const examEnteredAtRef = React.useRef<number>(0);
  const autoSubmittedRef = React.useRef<boolean>(false);

  // Apply .dark class on <html> and persist theme in localStorage
  React.useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage quota / private mode failures
    }
  }, [theme]);

  // Sync browser Back/Forward navigation between / and /admin
  React.useEffect(() => {
    const onPopState = () => {
      const onAdminUrl = isAdminPath();
      setAdminRoute(onAdminUrl);
      if (onAdminUrl) {
        setStep(student?.role === "admin" ? "admin" : "login");
      } else if (step === "admin") {
        setStep("login");
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [student, step]);

  // Restore authenticated session on reload based on current route (/ vs /admin)
  React.useEffect(() => {
    let active = true;
    const onAdminUrl = isAdminPath();
    api
      .me()
      .then((res) => {
        if (!active) return;
        if (onAdminUrl) {
          if (res.user.role === "admin") {
            setStudent(res.user);
            setStep("admin");
          } else {
            setStep("login");
          }
          return;
        }

        // On "/" route: never redirect to /admin
        if (res.user.role === "admin") {
          setStep("login");
          return;
        }

        setStudent(res.user);
        if (res.lockedResult) {
          setActiveResult(res.lockedResult);
          setStep("result");
        } else if (res.activeAttempt && res.activeAttempt.questions.length > 0) {
          setExamQuestions(res.activeAttempt.questions);
          answersRef.current = res.activeAttempt.answers;
          markedIdsRef.current = res.activeAttempt.markedIds;
          setAnswers(res.activeAttempt.answers);
          setMarkedIds(res.activeAttempt.markedIds);
          setRemainingSeconds(res.activeAttempt.remainingSeconds);
          setElapsedSeconds(res.activeAttempt.elapsedSeconds);
          deadlineMsRef.current =
            Date.now() + res.activeAttempt.remainingSeconds * 1000;
          elapsedOffsetRef.current = res.activeAttempt.elapsedSeconds;
          examEnteredAtRef.current = Date.now();
          autoSubmittedRef.current = false;
          setCurrentIndex(0);
          setStep("exam");
        } else {
          setStep("pre-exam");
        }
      })
      .catch(() => {
        // Not logged in — stay on login screen
      })
      .finally(() => {
        if (active) setBooting(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Countdown timer during active exam — auto-submits when 00:00 is reached
  React.useEffect(() => {
    if (step !== "exam") return;
    const tick = () => {
      const now = Date.now();
      const rem = Math.max(
        0,
        Math.ceil((deadlineMsRef.current - now) / 1000)
      );
      const elapsed =
        elapsedOffsetRef.current +
        Math.max(0, Math.floor((now - examEnteredAtRef.current) / 1000));
      setRemainingSeconds(rem);
      setElapsedSeconds(elapsed);

      if (rem === 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        void handleSubmitExam(true);
      }
    };
    tick();
    const intervalId = window.setInterval(tick, 500);
    return () => window.clearInterval(intervalId);
  }, [step]);

  React.useEffect(() => {
    return () => {
      if (loginTimerRef.current !== null) {
        window.clearTimeout(loginTimerRef.current);
      }
      if (progressTimerRef.current !== null) {
        window.clearTimeout(progressTimerRef.current);
      }
    };
  }, []);

  const clearPendingProgressSave = React.useCallback(() => {
    if (progressTimerRef.current !== null) {
      window.clearTimeout(progressTimerRef.current);
      progressTimerRef.current = null;
    }
  }, []);

  const scheduleProgressSave = React.useCallback(
    (nextAnswers: Record<string, OptionKey>, nextMarked: string[]) => {
      clearPendingProgressSave();
      progressTimerRef.current = window.setTimeout(() => {
        progressTimerRef.current = null;
        void api.saveProgress(nextAnswers, nextMarked).catch(() => {});
      }, 500);
    },
    [clearPendingProgressSave]
  );

  const toggleTheme = () =>
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));

  const handleLogin = async (studentId: string, password: string) => {
    setLoginError(null);
    setLoginLoading(true);
    const onAdminUrl = isAdminPath();
    try {
      const res = await api.login(studentId, password);
      if (onAdminUrl && res.user.role !== "admin") {
        setLoginLoading(false);
        void api.logout().catch(() => {});
        setLoginError("Admin credentials are required on /admin.");
        return;
      }

      setLoginLoading(false);
      setLoginSuccess(true);

      if (loginTimerRef.current !== null) {
        window.clearTimeout(loginTimerRef.current);
      }

      loginTimerRef.current = window.setTimeout(() => {
        loginTimerRef.current = null;
        setLoginSuccess(false);
        setStudent(res.user);

        if (onAdminUrl && res.user.role === "admin") {
          setStep("admin");
          return;
        }
        if (res.lockedResult) {
          setActiveResult(res.lockedResult);
          setStep("result");
          return;
        }
        setStep("pre-exam");
      }, 1150);
    } catch (err) {
      setLoginLoading(false);
      setLoginError(
        err instanceof Error ? err.message : "Invalid User ID or Password."
      );
    }
  };

  const handleStartExam = async () => {
    if (!student) return;
    clearPendingProgressSave();
    try {
      const data = await api.startExam(Boolean(student.isTrial));
      setExamQuestions(data.questions);
      setCurrentIndex(0);
      answersRef.current = data.answers;
      markedIdsRef.current = data.markedIds;
      setAnswers(data.answers);
      setMarkedIds(data.markedIds);
      setRemainingSeconds(data.remainingSeconds);
      setElapsedSeconds(data.elapsedSeconds);
      deadlineMsRef.current = Date.now() + data.remainingSeconds * 1000;
      elapsedOffsetRef.current = data.elapsedSeconds;
      examEnteredAtRef.current = Date.now();
      autoSubmittedRef.current = false;
      setActiveResult(null);
      setStep("exam");
    } catch (err) {
      const maybeData = (err as { data?: { lockedResult?: ExamResult } })?.data;
      if (maybeData?.lockedResult) {
        setActiveResult(maybeData.lockedResult);
        setStep("result");
      }
    }
  };

  const handleSelectOption = (questionId: string, option: OptionKey) => {
    const next = { ...answersRef.current, [questionId]: option };
    answersRef.current = next;
    setAnswers(next);
    scheduleProgressSave(next, markedIdsRef.current);
  };

  const handleToggleMark = (questionId: string) => {
    const prev = markedIdsRef.current;
    const next = prev.includes(questionId)
      ? prev.filter((id) => id !== questionId)
      : [...prev, questionId];
    markedIdsRef.current = next;
    setMarkedIds(next);
    scheduleProgressSave(answersRef.current, next);
  };

  const handleSubmitExam = async (autoSubmit = false) => {
    if (!student) return;
    clearPendingProgressSave();
    try {
      const { result } = await api.submitExam(answersRef.current, autoSubmit);
      setActiveResult(result);
      setStep("result");
    } catch (err) {
      if (autoSubmit) autoSubmittedRef.current = false;
      console.error("Failed to submit exam:", err);
    }
  };

  const handleLogout = async () => {
    clearPendingProgressSave();
    if (loginTimerRef.current !== null) {
      window.clearTimeout(loginTimerRef.current);
      loginTimerRef.current = null;
    }
    try {
      await api.logout();
    } catch {
      // Ignore network errors on logout
    }
    setStudent(null);
    setExamQuestions([]);
    answersRef.current = {};
    markedIdsRef.current = [];
    setAnswers({});
    setMarkedIds([]);
    setActiveResult(null);
    setLoginError(null);
    setLoginSuccess(false);
    setAdminRoute(isAdminPath());
    setStep("login");
  };

  return (
    <div className="relative min-h-screen text-foreground">
      <DotMatrixBackground theme={theme} />

      <div className="relative z-10 min-h-screen">
        <TopBar
          theme={theme}
          onToggleTheme={toggleTheme}
          examMeta={
            step === "exam"
              ? {
                  remainingSeconds,
                  attemptedCount: examQuestions.reduce(
                    (acc, q) => (answers[q.id] ? acc + 1 : acc),
                    0
                  ),
                  totalQuestions: examQuestions.length,
                }
              : undefined
          }
        />

        {!booting && step === "login" && (
          <LoginScreen
            isAdminRoute={adminRoute}
            error={loginError}
            loading={loginLoading}
            success={loginSuccess}
            onLogin={handleLogin}
          />
        )}

        {step === "pre-exam" && student && (
          <PreExamScreen
            student={student}
            onStartExam={handleStartExam}
            onLogout={handleLogout}
          />
        )}

        {step === "exam" && student && examQuestions.length > 0 && (
          <ExamRunnerScreen
            courseName={student.courseName}
            questions={examQuestions}
            currentIndex={currentIndex}
            answers={answers}
            markedIds={markedIds}
            onChangeIndex={setCurrentIndex}
            onSelectOption={handleSelectOption}
            onToggleMark={handleToggleMark}
            onSubmitExam={handleSubmitExam}
          />
        )}

        {step === "result" && activeResult && (
          <ResultScreen
            result={activeResult}
            onRetakeTrial={
              student?.isTrial
                ? () => {
                    navigatePath("/admin");
                    setAdminRoute(true);
                    setStep("admin");
                  }
                : undefined
            }
            onLogout={handleLogout}
          />
        )}

        {step === "admin" && student?.role === "admin" && (
          <AdminDashboard
            adminName={student.name}
            onStartTrialExam={() => {
              navigatePath("/");
              setAdminRoute(false);
              setStep("pre-exam");
            }}
            onLogout={handleLogout}
          />
        )}
      </div>
    </div>
  );
}

export default App;
