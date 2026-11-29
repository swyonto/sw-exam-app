import * as React from "react";
import {
  Activity,
  Cpu,
  Database,
  HardDrive,
  RefreshCw,
  Server,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/api";
import type { AdminHealthStats } from "@/types/exam";
import { cn } from "@/lib/utils";

function formatUptime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${h}h ${m}m ${s}s`;
}

export function HealthTab() {
  const [health, setHealth] = React.useState<AdminHealthStats | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadHealth = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.admin.health();
      setHealth(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch health");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadHealth();
  }, [loadHealth]);

  const heapPct =
    health && health.memory.heapTotalMb > 0
      ? Math.round((health.memory.heapUsedMb / health.memory.heapTotalMb) * 100)
      : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
            System &amp; Website Health
          </h1>
          <p className="text-sm text-muted-foreground">
            Live server runtime, Supabase database latency, and exam activity.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => void loadHealth()}
          disabled={loading}
        >
          <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          Refresh
        </Button>
      </div>

      {error && (
        <p className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}

      {health && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="rounded-xl">
              <CardContent className="pt-5">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Server Status</span>
                  <Activity className="h-4 w-4 text-emerald-400" />
                </div>
                <p className="mt-2 font-mono text-xl font-bold text-emerald-400">
                  ONLINE
                </p>
                <p className="mt-1 font-mono text-xs text-muted-foreground">
                  Uptime: {formatUptime(health.uptimeSeconds)}
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-xl">
              <CardContent className="pt-5">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Database</span>
                  <Database className="h-4 w-4 text-blue-500" />
                </div>
                <p className="mt-2 font-mono text-xl font-bold uppercase text-foreground">
                  {health.storeMode === "postgres" ? "Supabase PG" : "Memory"}
                </p>
                <p className="mt-1 font-mono text-xs text-muted-foreground">
                  Ping latency: {health.dbPingMs} ms
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-xl">
              <CardContent className="pt-5">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Active Exams Now</span>
                  <Server className="h-4 w-4 text-sky-400" />
                </div>
                <p className="mt-2 font-mono text-xl font-bold text-foreground">
                  {health.counts.activeExams}
                </p>
                <p className="mt-1 font-mono text-xs text-muted-foreground">
                  Submitted: {health.counts.submittedExams}
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-xl">
              <CardContent className="pt-5">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Node &amp; Environment</span>
                  <Cpu className="h-4 w-4 text-blue-400" />
                </div>
                <p className="mt-2 font-mono text-xl font-bold text-foreground">
                  {health.nodeVersion}
                </p>
                <p className="mt-1 font-mono text-xs text-muted-foreground">
                  {health.env} · {health.cpuCount} CPUs
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="rounded-2xl">
              <CardHeader className="border-b border-border/70 pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <HardDrive className="h-4 w-4 text-blue-500" />
                  Memory &amp; Runtime
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 pt-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Process RSS</span>
                  <span className="font-mono font-semibold">
                    {health.memory.rssMb} MB
                  </span>
                </div>
                <div className="space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Node Heap Used</span>
                    <span className="font-mono font-semibold">
                      {health.memory.heapUsedMb} / {health.memory.heapTotalMb} MB (
                      {heapPct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full rounded-full bg-blue-500"
                      style={{ width: `${heapPct}%` }}
                    />
                  </div>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">System Free / Total</span>
                  <span className="font-mono">
                    {health.memory.systemFreeMb} / {health.memory.systemTotalMb} MB
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">OS Platform</span>
                  <span className="font-mono text-xs">{health.platform}</span>
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-2xl">
              <CardHeader className="border-b border-border/70 pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Database className="h-4 w-4 text-blue-500" />
                  Website Inventory
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 pt-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Registered Students</span>
                  <span className="font-mono font-semibold">
                    {health.counts.students}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Courses Configured</span>
                  <span className="font-mono font-semibold">
                    {health.counts.categories}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Questions in DB</span>
                  <span className="font-mono font-semibold">
                    {health.counts.questions}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Server Timestamp</span>
                  <span className="font-mono text-xs">
                    {new Date(health.serverTime).toLocaleString()}
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

