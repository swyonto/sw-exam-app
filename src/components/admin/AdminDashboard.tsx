import * as React from "react";
import {
  Activity,
  BarChart3,
  BookOpen,
  LogOut,
  PlayCircle,
  Users,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AnalyticsTab } from "@/components/admin/AnalyticsTab";
import { StudentsTab } from "@/components/admin/StudentsTab";
import { CoursesTab } from "@/components/admin/CoursesTab";
import { HealthTab } from "@/components/admin/HealthTab";
import { api } from "@/lib/api";
import type { AdminOverview } from "@/types/exam";
import { cn } from "@/lib/utils";

type AdminSection = "analytics" | "students" | "courses" | "health";

interface AdminDashboardProps {
  adminName: string;
  onStartTrialExam: () => void;
  onLogout: () => void;
}

const NAV_ITEMS: {
  id: AdminSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "students", label: "Students", icon: Users },
  { id: "courses", label: "Courses", icon: BookOpen },
  { id: "health", label: "Health", icon: Activity },
];

export function AdminDashboard({
  adminName,
  onStartTrialExam,
  onLogout,
}: AdminDashboardProps) {
  const [section, setSection] = React.useState<AdminSection>("analytics");
  const [overview, setOverview] = React.useState<AdminOverview | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadOverview = React.useCallback(async () => {
    setError(null);
    try {
      const data = await api.admin.overview();
      setOverview(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load admin data");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 lg:flex-row sm:px-6">
      {/* Glassmorphic Sidebar */}
      <aside className="w-full shrink-0 lg:w-60">
        <Card className="sticky top-22 flex flex-col justify-between rounded-2xl p-3">
          <div>
            <div className="mb-3 border-b border-border/70 px-3 pb-3 pt-1">
              <p className="text-[11px] font-medium uppercase tracking-wider text-blue-400">
                Admin Panel
              </p>
              <p className="truncate text-sm font-semibold text-foreground">
                {adminName}
              </p>
            </div>

            <nav className="grid grid-cols-2 gap-1.5 lg:grid-cols-1">
              {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
                const active = section === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setSection(id);
                      if (id === "analytics") void loadOverview();
                    }}
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-all cursor-pointer",
                      active
                        ? "border border-blue-500/40 bg-blue-500/15 text-blue-500 dark:text-blue-400 shadow-sm"
                        : "border border-transparent text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="mt-4 space-y-2 border-t border-border/70 pt-3">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onStartTrialExam}
              className="w-full justify-start"
            >
              <PlayCircle className="h-4 w-4 text-blue-400" />
              Trial Exam View
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onLogout}
              className="w-full justify-start text-destructive hover:bg-destructive/15"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </Button>
          </div>
        </Card>
      </aside>

      {/* Main Content */}
      <section className="min-w-0 flex-1">
        {error && (
          <p className="mb-4 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </p>
        )}

        {loading && !overview ? (
          <Card className="rounded-2xl p-8 text-center text-sm text-muted-foreground">
            Loading Admin Dashboard...
          </Card>
        ) : (
          <>
            {section === "analytics" && overview && (
              <AnalyticsTab overview={overview} />
            )}
            {section === "students" && overview && (
              <StudentsTab
                students={overview.students}
                categories={overview.categories}
                onRefresh={loadOverview}
              />
            )}
            {section === "courses" && overview && (
              <CoursesTab
                categories={overview.categories}
                questionCounts={overview.questionCounts}
                onRefreshOverview={loadOverview}
              />
            )}
            {section === "health" && <HealthTab />}
          </>
        )}
      </section>
    </div>
  );
}

