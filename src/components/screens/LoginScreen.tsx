import { AuthForm } from "@/components/ui/sign-in-1";

interface LoginScreenProps {
  isAdminRoute?: boolean;
  error: string | null;
  loading?: boolean;
  success?: boolean;
  onLogin: (studentId: string, password: string) => void;
}

export function LoginScreen({
  isAdminRoute = false,
  error,
  loading,
  success,
  onLogin,
}: LoginScreenProps) {
  return (
    <main className="flex min-h-[calc(100vh-4.5rem)] w-full items-center justify-center p-4">
      <div className="w-full">
        <AuthForm
          logoSrc="/logo.png"
          logoAlt="Exam Portal Logo"
          title={isAdminRoute ? "Admin Sign In" : "Sign in to Account"}
          description={
            isAdminRoute
              ? "Enter your Admin ID and Password to open the dashboard."
              : "Enter your Student ID and Password to continue."
          }
          error={error}
          loading={loading}
          success={success}
          onLoginSubmit={onLogin}
          footerContent={
            <span>Official Examination Portal · Secure Session</span>
          }
        />
      </div>
    </main>
  );
}
