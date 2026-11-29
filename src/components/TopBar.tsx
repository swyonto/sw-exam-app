import { CheckCircle2, Clock } from "lucide-react";
import { motion } from "motion/react";
import { BrandLogo } from "@/components/BrandLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { formatTimeMMSS } from "@/lib/examEngine";
import { cn } from "@/lib/utils";

interface TopBarProps {
  theme: "dark" | "light";
  onToggleTheme: () => void;
  examMeta?: {
    remainingSeconds: number;
    attemptedCount: number;
    totalQuestions: number;
  };
}

export function TopBar({ theme, onToggleTheme, examMeta }: TopBarProps) {
  const isTimeOver = examMeta ? examMeta.remainingSeconds <= 0 : false;
  const isLowTime =
    examMeta !== undefined &&
    examMeta.remainingSeconds > 0 &&
    examMeta.remainingSeconds <= 120;

  return (
    <motion.header
      initial={{ y: -12, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      className="sticky top-0 z-30 w-full px-3 pt-3 sm:px-6"
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 rounded-xl border px-4 glass-panel">
        {/* Left: Logo Icon + EXAM PORTAL heading */}
        <div className="flex items-center gap-3">
          <BrandLogo size="md" />
          <span className="font-['Iceland',sans-serif] text-2xl font-bold tracking-[0.16em] text-foreground uppercase [text-shadow:0_0_0.75px_currentColor] sm:text-3xl">
            EXAM PORTAL
          </span>
        </div>

        {/* Center/Right: Time + Attempt pills (during exam) + Monochrome Theme Toggle */}
        <div className="flex items-center gap-2 sm:gap-3">
          {examMeta && (
            <>
              <div
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs transition-colors sm:px-3 sm:text-sm",
                  isTimeOver
                    ? "border-destructive/50 bg-destructive/15 text-destructive"
                    : isLowTime
                      ? "border-amber-500/50 bg-amber-500/15 text-amber-400"
                      : "border-border bg-secondary/70 text-foreground"
                )}
              >
                <Clock
                  className={cn(
                    "h-3.5 w-3.5 sm:h-4 sm:w-4",
                    !isTimeOver && !isLowTime && "text-blue-500"
                  )}
                />
                <span className="text-muted-foreground">Time:</span>
                <span className="font-mono font-semibold">
                  {isTimeOver
                    ? "00:00 · Over"
                    : formatTimeMMSS(examMeta.remainingSeconds)}
                </span>
              </div>

              <div className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-secondary/70 px-2.5 py-1 text-xs text-foreground sm:px-3 sm:text-sm">
                <CheckCircle2 className="h-3.5 w-3.5 text-blue-500 sm:h-4 sm:w-4" />
                <span className="text-muted-foreground">Attempt:</span>
                <span className="font-mono font-semibold">
                  <span className="text-blue-500">
                    {examMeta.attemptedCount}
                  </span>
                  <span className="mx-0.5 text-muted-foreground">/</span>
                  <span>{examMeta.totalQuestions}</span>
                </span>
              </div>
            </>
          )}

          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        </div>
      </div>
    </motion.header>
  );
}
