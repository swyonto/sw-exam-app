import { Moon, Sun } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/utils";

interface ThemeToggleProps {
  theme: "dark" | "light";
  onToggle: () => void;
  className?: string;
}

/**
 * Monochrome black-and-white pill toggle switch with spring micro-interactions.
 */
export function ThemeToggle({ theme, onToggle, className }: ThemeToggleProps) {
  const isDark = theme === "dark";

  return (
    <motion.button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={`Switch to ${isDark ? "light" : "dark"} mode`}
      onClick={onToggle}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.93 }}
      transition={{ type: "spring", stiffness: 520, damping: 28 }}
      className={cn(
        "relative inline-flex h-8 w-16 shrink-0 items-center rounded-full border p-1 cursor-pointer transition-colors duration-300",
        isDark
          ? "border-white/20 bg-zinc-900/95 shadow-[inset_0_1px_4px_rgba(0,0,0,0.8)] hover:border-white/40"
          : "border-zinc-300 bg-zinc-200/90 shadow-[inset_0_1px_3px_rgba(0,0,0,0.12)] hover:border-zinc-400",
        className
      )}
    >
      {/* Background track icons */}
      <span className="flex w-full items-center justify-between px-1">
        <Sun
          className={cn(
            "h-3.5 w-3.5 transition-opacity duration-200",
            isDark ? "text-zinc-500 opacity-55" : "opacity-0"
          )}
        />
        <Moon
          className={cn(
            "h-3.5 w-3.5 transition-opacity duration-200",
            isDark ? "opacity-0" : "text-zinc-500 opacity-65"
          )}
        />
      </span>

      {/* Sliding monochrome thumb */}
      <motion.span
        layout
        transition={{ type: "spring", stiffness: 550, damping: 30 }}
        className={cn(
          "absolute flex h-6 w-6 items-center justify-center rounded-full shadow-md",
          isDark
            ? "right-1 bg-white text-black"
            : "left-1 bg-zinc-950 text-white"
        )}
      >
        <AnimatePresence mode="wait" initial={false}>
          {isDark ? (
            <motion.span
              key="moon"
              initial={{ rotate: -65, scale: 0.5, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              exit={{ rotate: 65, scale: 0.5, opacity: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="flex items-center justify-center"
            >
              <Moon className="h-3.5 w-3.5" />
            </motion.span>
          ) : (
            <motion.span
              key="sun"
              initial={{ rotate: 65, scale: 0.5, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              exit={{ rotate: -65, scale: 0.5, opacity: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="flex items-center justify-center"
            >
              <Sun className="h-3.5 w-3.5" />
            </motion.span>
          )}
        </AnimatePresence>
      </motion.span>
    </motion.button>
  );
}
