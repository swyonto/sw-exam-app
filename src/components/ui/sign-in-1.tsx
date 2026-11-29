import * as React from "react";
import { Check, Eye, EyeOff, Lock, LogIn, Smile, User } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface AuthFormProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, "onSubmit"> {
  logoSrc: string;
  logoAlt?: string;
  title: string;
  description?: string;
  error?: string | null;
  loading?: boolean;
  success?: boolean;
  onLoginSubmit: (studentId: string, password: string) => void;
  footerContent?: React.ReactNode;
}

interface AnimatedFieldProps {
  id: string;
  label: string;
  type: string;
  placeholder: string;
  autoComplete: string;
  value: string;
  onChange: (value: string) => void;
  icon: React.ReactNode;
  rightSlot?: React.ReactNode;
  delay?: number;
  disabled?: boolean;
  maskCharacters?: boolean;
  showDotMeter?: boolean;
  readyLength?: number;
}

/**
 * Shared animated input field:
 * - Steady blue border, icon, label, and text whenever focused or filled (zero white/blue blink).
 * - Jumping/flying-in character animation for each newly typed character.
 */
function AnimatedField({
  id,
  label,
  type,
  placeholder,
  autoComplete,
  value,
  onChange,
  icon,
  rightSlot,
  delay = 0,
  disabled = false,
  maskCharacters = false,
  showDotMeter = false,
  readyLength,
}: AnimatedFieldProps) {
  const [focused, setFocused] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const overlayRef = React.useRef<HTMLDivElement | null>(null);

  const trimmedLen = value.trim().length;
  const hasValue = value.length > 0;
  const isActive = focused || hasValue;
  const isReadyCount =
    readyLength !== undefined ? trimmedLen === readyLength : trimmedLen > 0;
  const chars = React.useMemo(() => Array.from(value), [value]);

  const syncScroll = () => {
    if (inputRef.current && overlayRef.current) {
      overlayRef.current.scrollLeft = inputRef.current.scrollLeft;
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.35, ease: "easeOut" }}
      className="grid gap-1.5"
    >
      <div className="flex items-center justify-between">
        <Label
          htmlFor={id}
          className={cn(
            "text-xs font-medium transition-colors duration-200",
            isActive ? "text-blue-500 dark:text-blue-400" : "text-muted-foreground"
          )}
        >
          {label}
        </Label>

        <AnimatePresence mode="wait">
          {trimmedLen > 0 && isReadyCount && (
            <motion.span
              key="ready"
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.7 }}
              transition={{ type: "spring", stiffness: 450, damping: 26 }}
              className="inline-flex items-center gap-1 text-[10px] font-medium text-blue-500 dark:text-blue-400"
            >
              <Check className="h-3 w-3" />
              Ready
            </motion.span>
          )}
          {trimmedLen > 0 && !isReadyCount && readyLength !== undefined && (
            <motion.span
              key="count"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="font-mono text-[10px] text-muted-foreground"
            >
              {trimmedLen}/{readyLength}
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      <motion.div
        animate={{ scale: focused ? 1.012 : 1 }}
        transition={{ type: "spring", stiffness: 450, damping: 30 }}
        className="relative"
      >
        {/* Steady blue halo when focused or non-empty */}
        <motion.div
          aria-hidden="true"
          animate={{
            opacity: isActive ? (focused ? 1 : 0.45) : 0,
            scale: isActive ? 1 : 0.98,
          }}
          transition={{ duration: 0.2 }}
          className="pointer-events-none absolute -inset-[1px] rounded-md bg-blue-500/35 blur-[2px]"
        />

        {/* Leading icon stays steadily blue when focused or non-empty */}
        <span
          className={cn(
            "pointer-events-none absolute inset-y-0 left-3 z-20 flex items-center transition-colors duration-200",
            isActive ? "text-blue-500" : "text-muted-foreground"
          )}
        >
          {icon}
        </span>

        {/* Native accessible input with transparent text & visible blue caret */}
        <Input
          ref={inputRef}
          id={id}
          type={type}
          disabled={disabled}
          placeholder={placeholder}
          autoComplete={autoComplete}
          value={value}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onScroll={syncScroll}
          onChange={(e) => {
            onChange(e.target.value);
            requestAnimationFrame(syncScroll);
          }}
          className={cn(
            "relative z-10 h-10 bg-background/85 pl-9 font-mono text-sm tracking-normal text-transparent caret-blue-500 selection:bg-blue-500/25 transition-colors duration-200",
            rightSlot ? (showDotMeter ? "pr-20" : "pr-10") : "pr-3",
            isActive ? "border-blue-500/80" : "border-border/80"
          )}
          required
        />

        {/* Jumping / flying-in character overlay in steady blue */}
        <div
          ref={overlayRef}
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-y-0 left-0 right-0 z-10 flex items-center overflow-hidden whitespace-pre pl-9 font-mono text-sm tracking-normal text-blue-600 dark:text-blue-400",
            rightSlot ? (showDotMeter ? "pr-20" : "pr-10") : "pr-3"
          )}
        >
          {chars.map((char, idx) => (
            <motion.span
              key={idx}
              initial={{ opacity: 0, y: -9, scale: 0.65 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{
                type: "spring",
                stiffness: 540,
                damping: 22,
              }}
              className="inline-block"
            >
              {maskCharacters ? "•" : char === " " ? "\u00A0" : char}
            </motion.span>
          ))}
        </div>

        {/* Password length dot meter + right slot */}
        {(showDotMeter || rightSlot) && (
          <div className="absolute inset-y-0 right-0 z-20 flex items-center gap-1.5">
            {showDotMeter && hasValue && (
              <div
                aria-hidden="true"
                className="pointer-events-none flex items-center gap-1 pr-0.5"
              >
                {[0, 1, 2, 3].map((idx) => {
                  const lit = value.length > idx * 2;
                  return (
                    <motion.span
                      key={idx}
                      animate={{
                        scale: lit ? 1 : 0.65,
                        opacity: lit ? 1 : 0.25,
                      }}
                      transition={{
                        type: "spring",
                        stiffness: 500,
                        damping: 25,
                      }}
                      className={cn(
                        "h-1.5 w-1.5 rounded-full",
                        lit ? "bg-blue-500" : "bg-muted-foreground"
                      )}
                    />
                  );
                })}
              </div>
            )}
            {rightSlot}
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}

/**
 * Monochrome glassmorphic AuthForm with steady blue jumping-character inputs and smooth blue success transition.
 */
const AuthForm = React.forwardRef<HTMLDivElement, AuthFormProps>(
  (
    {
      className,
      logoSrc,
      logoAlt = "Portal Logo",
      title,
      description,
      error,
      loading = false,
      success = false,
      onLoginSubmit,
      footerContent,
      ...props
    },
    ref
  ) => {
    const [studentId, setStudentId] = React.useState("");
    const [password, setPassword] = React.useState("");
    const [showPassword, setShowPassword] = React.useState(false);
    const [btnHovered, setBtnHovered] = React.useState(false);

    const isReady =
      Boolean(studentId.trim() && password) && !loading && !success;

    const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      if (!isReady) return;
      onLoginSubmit(studentId.trim(), password);
    };

    return (
      <div
        className={cn("flex flex-col items-center justify-center", className)}
      >
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.96 }}
          animate={{
            opacity: 1,
            y: 0,
            scale: success ? 1.01 : 1,
            x: error ? [0, -6, 6, -4, 4, 0] : 0,
          }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-[390px]"
        >
          <Card ref={ref} className="w-full rounded-2xl" {...props}>
            <CardHeader className="space-y-1 pb-5 pt-7 text-center">
              <motion.div
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{
                  delay: 0.08,
                  type: "spring",
                  stiffness: 360,
                  damping: 22,
                }}
                whileHover={{ scale: 1.07, rotate: -3 }}
                className="mb-3 flex justify-center"
              >
                <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-xl border border-white/15 bg-black p-1.5 shadow-md">
                  <img
                    src={logoSrc}
                    alt={logoAlt}
                    className="h-full w-full object-contain"
                  />
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.14, duration: 0.32 }}
              >
                <CardTitle className="text-[22px] font-semibold tracking-tight">
                  {title}
                </CardTitle>
                {description && (
                  <CardDescription className="mt-1 text-sm text-muted-foreground">
                    {description}
                  </CardDescription>
                )}
              </motion.div>
            </CardHeader>

            <CardContent className="pb-7">
              <form onSubmit={handleSubmit} className="grid gap-4">
                <AnimatedField
                  id="student-id"
                  label="User ID"
                  type="text"
                  placeholder="Enter 10-digit Student ID"
                  autoComplete="username"
                  value={studentId}
                  onChange={setStudentId}
                  icon={<User className="h-4 w-4" />}
                  delay={0.18}
                  disabled={success}
                  readyLength={10}
                />

                <AnimatedField
                  id="student-password"
                  label="Password"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  value={password}
                  onChange={setPassword}
                  icon={<Lock className="h-4 w-4" />}
                  delay={0.24}
                  disabled={success}
                  maskCharacters={!showPassword}
                  showDotMeter
                  rightSlot={
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.85 }}
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                      className="flex h-full items-center px-3 text-muted-foreground hover:text-blue-400 cursor-pointer transition-colors"
                    >
                      <AnimatePresence mode="wait" initial={false}>
                        {showPassword ? (
                          <motion.span
                            key="eye-off"
                            initial={{ opacity: 0, scale: 0.7 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.7 }}
                            transition={{ duration: 0.14 }}
                          >
                            <EyeOff className="h-4 w-4 text-blue-400" />
                          </motion.span>
                        ) : (
                          <motion.span
                            key="eye"
                            initial={{ opacity: 0, scale: 0.7 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.7 }}
                            transition={{ duration: 0.14 }}
                          >
                            <Eye className="h-4 w-4" />
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </motion.button>
                  }
                />

                <AnimatePresence>
                  {error && (
                    <motion.p
                      role="alert"
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                    >
                      {error}
                    </motion.p>
                  )}
                </AnimatePresence>

                <motion.button
                  type="submit"
                  disabled={!isReady && !success}
                  onHoverStart={() => setBtnHovered(true)}
                  onHoverEnd={() => setBtnHovered(false)}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: success ? 0 : 0.3, duration: 0.3 }}
                  whileHover={
                    isReady
                      ? {
                          scale: 1.025,
                          y: -1,
                        }
                      : undefined
                  }
                  whileTap={isReady ? { scale: 0.97 } : undefined}
                  className={cn(
                    "relative mt-1 inline-flex h-10 w-full items-center justify-center gap-2 overflow-hidden rounded-lg px-4 text-sm font-semibold transition-all duration-300 cursor-pointer",
                    "bg-primary text-primary-foreground shadow-sm hover:shadow-[0_10px_26px_-6px_rgba(255,255,255,0.28)]",
                    !isReady &&
                      !success &&
                      "disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
                  )}
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {success ? (
                      <motion.span
                        key="success"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.22, ease: "easeOut" }}
                        className="inline-flex items-center gap-2.5"
                      >
                        <span className="relative inline-flex items-center justify-center">
                          {/* Joyful mini particle burst around Smile */}
                          {[
                            { x: -12, y: -9, delay: 0.05 },
                            { x: 12, y: -10, delay: 0.08 },
                            { x: -14, y: 4, delay: 0.1 },
                            { x: 14, y: 4, delay: 0.12 },
                            { x: 0, y: -13, delay: 0.04 },
                          ].map((p, idx) => (
                            <motion.span
                              key={idx}
                              aria-hidden="true"
                              initial={{ scale: 0, x: 0, y: 0, opacity: 1 }}
                              animate={{
                                scale: [0, 1.2, 0],
                                x: p.x,
                                y: p.y,
                                opacity: [1, 1, 0],
                              }}
                              transition={{
                                duration: 0.65,
                                delay: p.delay,
                                ease: "easeOut",
                              }}
                              className="pointer-events-none absolute h-1.5 w-1.5 rounded-full bg-blue-500"
                            />
                          ))}

                          <motion.span
                            initial={{ scale: 0.4, rotate: -25 }}
                            animate={{
                              scale: [0.4, 1.35, 0.95, 1.15, 1.05],
                              y: [0, -5, 1, -2, 0],
                              rotate: [-20, 16, -12, 8, 0],
                            }}
                            transition={{
                              duration: 0.72,
                              ease: "easeOut",
                            }}
                            className="inline-flex text-blue-500"
                          >
                            <Smile className="h-5 w-5" />
                          </motion.span>
                        </span>
                        <motion.span
                          initial={{ opacity: 0, x: -4 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.1, duration: 0.25 }}
                        >
                          Logging in...
                        </motion.span>
                      </motion.span>
                    ) : (
                      <motion.span
                        key="idle"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="inline-flex items-center gap-2"
                      >
                        <motion.span
                          animate={{ x: btnHovered && isReady ? 3 : 0 }}
                          transition={{
                            type: "spring",
                            stiffness: 500,
                            damping: 25,
                          }}
                          className="flex items-center"
                        >
                          <LogIn className="h-4 w-4" />
                        </motion.span>
                        <span>{loading ? "Signing in..." : "Login"}</span>
                      </motion.span>
                    )}
                  </AnimatePresence>

                  {success && (
                    <motion.span
                      aria-hidden="true"
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 1.05, ease: "easeInOut" }}
                      className="absolute bottom-0 left-0 right-0 h-[2px] origin-left bg-blue-500"
                    />
                  )}
                </motion.button>
              </form>
            </CardContent>
          </Card>
        </motion.div>

        {footerContent && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35, duration: 0.35 }}
            className="mt-5 w-full max-w-[390px] px-4 text-center text-xs text-muted-foreground"
          >
            {footerContent}
          </motion.div>
        )}
      </div>
    );
  }
);
AuthForm.displayName = "AuthForm";

export { AuthForm };
