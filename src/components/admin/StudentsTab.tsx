import * as React from "react";
import {
  ChevronDown,
  ChevronUp,
  ChevronsUpDown,
  Edit2,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Option, Select } from "@/components/ui/select";
import { api } from "@/lib/api";
import type { AdminStudent, CategoryId, CourseCategory } from "@/types/exam";
import { cn } from "@/lib/utils";

interface StudentsTabProps {
  students: AdminStudent[];
  categories: CourseCategory[];
  onRefresh: () => Promise<void>;
}

function suggestNextStudentId(students: AdminStudent[]): string {
  const prefix = "202612";
  let maxSuffix = 0;
  for (const s of students) {
    if (s.studentId.startsWith(prefix) && /^\d{10}$/.test(s.studentId)) {
      const n = Number(s.studentId.slice(prefix.length));
      if (n > maxSuffix) maxSuffix = n;
    }
  }
  return `${prefix}${String(maxSuffix + 1).padStart(4, "0")}`;
}

export function StudentsTab({
  students,
  categories,
  onRefresh,
}: StudentsTabProps) {
  const [search, setSearch] = React.useState("");
  const [courseFilter, setCourseFilter] = React.useState<"all" | CategoryId>("all");
  type SortKey = "name" | "studentId" | "categoryId" | "result";
  type SortDir = "asc" | "desc";
  const [sortKey, setSortKey] = React.useState<SortKey>("name");
  const [sortDir, setSortDir] = React.useState<SortDir>("asc");
  const [modalMode, setModalMode] = React.useState<"add" | "edit" | null>(null);
  const [editingStudent, setEditingStudent] = React.useState<AdminStudent | null>(
    null
  );
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [studentId, setStudentId] = React.useState("");
  const [password, setPassword] = React.useState("exam@123");
  const [name, setName] = React.useState("");
  const [contactNumber, setContactNumber] = React.useState("");
  const [dob, setDob] = React.useState("");
  const [categoryId, setCategoryId] = React.useState<CategoryId>("graphic");
  const [allowReattempt, setAllowReattempt] = React.useState(false);

  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = students.filter((s) => {
      if (courseFilter !== "all" && s.categoryId !== courseFilter) return false;
      if (!q) return true;
      const toggleSort = (key: typeof sortKey) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortKey(key); setSortDir("asc"); }
  };

  const SortIcon = ({ col }: { col: typeof sortKey }) => {
    if (sortKey !== col) return <ChevronsUpDown className="h-3 w-3 opacity-30 transition-opacity group-hover:opacity-70" />;
    return sortDir === "asc"
      ? <ChevronUp className="h-3 w-3 text-blue-400 transition-transform" />
      : <ChevronDown className="h-3 w-3 text-blue-400 transition-transform" />;
  };

  const thBtn = "group inline-flex cursor-pointer select-none items-center gap-1 font-medium transition-colors hover:text-foreground";

  return (
        s.studentId.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.contactNumber.toLowerCase().includes(q)
      );
    });

    const dir = sortDir === "asc" ? 1 : -1;
    list.sort((a, b) => {
      if (sortKey === "name") return dir * a.name.localeCompare(b.name);
      if (sortKey === "studentId") return dir * a.studentId.localeCompare(b.studentId);
      if (sortKey === "categoryId") return dir * a.categoryId.localeCompare(b.categoryId);
      if (sortKey === "result") {
        const rank = (s: AdminStudent) =>
          s.result?.status === "submitted" ? (s.result.percentage ?? 0) :
          s.result?.status === "in_progress" ? -1 : -2;
        return dir * (rank(a) - rank(b));
      }
      return 0;
    });
    return list;
  }, [students, search, courseFilter, sortKey, sortDir]);

  const openAdd = () => {
    setError(null);
    setEditingStudent(null);
    setStudentId(suggestNextStudentId(students));
    setPassword("exam@123");
    setName("");
    setContactNumber("");
    setDob("");
    setCategoryId(categories[0]?.id || "graphic");
    setAllowReattempt(false);
    setModalMode("add");
  };

  const openEdit = (s: AdminStudent) => {
    setError(null);
    setEditingStudent(s);
    setStudentId(s.studentId);
    setPassword("");
    setName(s.name);
    setContactNumber(s.contactNumber || "");
    setDob(s.dob || "");
    setCategoryId(s.categoryId);
    setAllowReattempt(s.allowReattempt);
    setModalMode("edit");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      if (modalMode === "add") {
        await api.admin.createStudent({
          studentId: studentId.trim(),
          password: password || "exam@123",
          name: name.trim(),
          contactNumber: contactNumber.trim(),
          dob,
          categoryId,
        });
      } else if (modalMode === "edit" && editingStudent) {
        await api.admin.updateStudent(editingStudent.id, {
          studentId: studentId.trim(),
          password: password.trim() || undefined,
          name: name.trim(),
          contactNumber: contactNumber.trim(),
          dob,
          categoryId,
          allowReattempt,
        });
      }
      await onRefresh();
      setModalMode(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save student");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (s: AdminStudent) => {
    if (!window.confirm(`Delete student ${s.name} (${s.studentId})?`)) return;
    await api.admin.deleteStudent(s.id);
    await onRefresh();
  };

  const handleQuickReattempt = async (s: AdminStudent) => {
    await api.admin.updateStudent(s.id, { allowReattempt: !s.allowReattempt });
    await onRefresh();
  };

  const renderResult = (s: AdminStudent) => {
    if (s.result?.status === "submitted") {
      const toggleSort = (key: typeof sortKey) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortKey(key); setSortDir("asc"); }
  };

  const SortIcon = ({ col }: { col: typeof sortKey }) => {
    if (sortKey !== col) return <ChevronsUpDown className="h-3 w-3 opacity-30 transition-opacity group-hover:opacity-70" />;
    return sortDir === "asc"
      ? <ChevronUp className="h-3 w-3 text-blue-400 transition-transform" />
      : <ChevronDown className="h-3 w-3 text-blue-400 transition-transform" />;
  };

  const thBtn = "group inline-flex cursor-pointer select-none items-center gap-1 font-medium transition-colors hover:text-foreground";

  return (
        <div className="space-y-0.5">
          <div className="font-mono font-semibold text-foreground">
            {s.result.percentage}% · {s.result.gradeLabel}
          </div>
          <div className="font-mono text-[11px] text-muted-foreground">
            {s.result.correctCount}/{s.result.totalQuestions} · Att{" "}
            {s.result.attemptedCount}
          </div>
        </div>
      );
    }
    if (s.result?.status === "in_progress") {
      const toggleSort = (key: typeof sortKey) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortKey(key); setSortDir("asc"); }
  };

  const SortIcon = ({ col }: { col: typeof sortKey }) => {
    if (sortKey !== col) return <ChevronsUpDown className="h-3 w-3 opacity-30 transition-opacity group-hover:opacity-70" />;
    return sortDir === "asc"
      ? <ChevronUp className="h-3 w-3 text-blue-400 transition-transform" />
      : <ChevronDown className="h-3 w-3 text-blue-400 transition-transform" />;
  };

  const thBtn = "group inline-flex cursor-pointer select-none items-center gap-1 font-medium transition-colors hover:text-foreground";

  return (
        <span className="font-mono text-amber-400">
          In Progress ({s.result.attemptedCount}/{s.result.totalQuestions})
        </span>
      );
    }
    return <span className="text-muted-foreground">Not Attempted</span>;
  };

  const renderActions = (s: AdminStudent) => (
    <div className="inline-flex items-center gap-1.5">
      <Button
        type="button"
        size="sm"
        variant={s.allowReattempt ? "default" : "outline"}
        title={
          s.allowReattempt
            ? "Re-attempt unlocked (click to lock)"
            : "Allow re-attempt"
        }
        onClick={() => handleQuickReattempt(s)}
        className={cn(
          "h-8 px-2 text-xs",
          s.allowReattempt &&
            "bg-amber-500 text-slate-950 hover:bg-amber-400"
        )}
      >
        <RotateCcw className="h-3.5 w-3.5" />
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => openEdit(s)}
        className="h-8 px-2"
        aria-label={`Edit ${s.name}`}
      >
        <Edit2 className="h-3.5 w-3.5" />
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => handleDelete(s)}
        className="h-8 px-2 text-destructive hover:bg-destructive/15"
        aria-label={`Delete ${s.name}`}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </Button>
    </div>
  );

  const toggleSort = (key: typeof sortKey) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortKey(key); setSortDir("asc"); }
  };

  const SortIcon = ({ col }: { col: typeof sortKey }) => {
    if (sortKey !== col) return <ChevronsUpDown className="h-3 w-3 opacity-30 transition-opacity group-hover:opacity-70" />;
    return sortDir === "asc"
      ? <ChevronUp className="h-3 w-3 text-blue-400 transition-transform" />
      : <ChevronDown className="h-3 w-3 text-blue-400 transition-transform" />;
  };

  const thBtn = "group inline-flex cursor-pointer select-none items-center gap-1 font-medium transition-colors hover:text-foreground";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
            Students
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage student IDs (<span className="font-mono">202612XXXX</span>),
            default passwords (<span className="font-mono">exam@123</span>),
            courses, and results.
          </p>
        </div>
        <Button
          type="button"
          onClick={openAdd}
          className="bg-blue-600 text-white hover:bg-blue-500"
        >
          <UserPlus className="h-4 w-4" />
          Add Student
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ID, name, or contact..."
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {(["all", ...categories.map((c) => c.id)] as const).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setCourseFilter(id)}
              className={cn(
                "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                courseFilter === id
                  ? "border-blue-500 bg-blue-500/15 text-blue-400"
                  : "border-border bg-secondary/50 text-muted-foreground hover:text-foreground"
              )}
            >
              {id === "all"
                ? "All Courses"
                : categoryMap.get(id)?.shortName || id}
            </button>
          ))}
        </div>
      </div>

      {/* Students Table */}
      <Card className="rounded-2xl">
        <CardContent className="pt-5">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No students match the current filter.
            </p>
          ) : (
            <>
              {/* Mobile stacked list (no horizontal scroll) */}
              <div className="divide-y divide-border/50 md:hidden">
                {filtered.map((s) => (
                  <div key={s.id} className="space-y-2.5 py-3.5 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">
                          {s.name}
                        </p>
                        <p className="font-mono text-xs font-semibold text-blue-400">
                          {s.studentId}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full border border-blue-500/30 bg-blue-500/10 px-2.5 py-0.5 text-xs text-blue-400">
                        {categoryMap.get(s.categoryId)?.shortName || s.categoryId}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="font-mono text-muted-foreground">
                        <span>{s.contactNumber || "—"}</span>
                        <span className="mx-1.5">·</span>
                        <span>DOB: {s.dob || "—"}</span>
                      </div>
                      <div>{renderResult(s)}</div>
                    </div>
                    <div className="flex justify-end">{renderActions(s)}</div>
                  </div>
                ))}
              </div>

              {/* Desktop compact 5-column table (fits container cleanly with no x-scroll) */}
              <table className="hidden w-full table-auto text-left text-sm md:table">
                <thead>
                  <tr className="border-b border-border/70 text-xs text-muted-foreground">
                    <th className="pb-3 pr-3 font-medium">
                      <button type="button" onClick={() => toggleSort("name")} className={thBtn}>
                        Student <SortIcon col="name" />
                      </button>
                    </th>
                    <th className="pb-3 pr-3 font-medium">Contact / DOB</th>
                    <th className="pb-3 pr-3 font-medium">
                      <button type="button" onClick={() => toggleSort("categoryId")} className={thBtn}>
                        Course <SortIcon col="categoryId" />
                      </button>
                    </th>
                    <th className="pb-3 pr-3 font-medium">
                      <button type="button" onClick={() => toggleSort("result")} className={thBtn}>
                        Result <SortIcon col="result" />
                      </button>
                    </th>
                    <th className="pb-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {filtered.map((s) => (
                    <tr key={s.id} className="align-middle">
                      <td className="max-w-[180px] py-3 pr-3">
                        <div className="truncate font-medium text-foreground">
                          {s.name}
                        </div>
                        <div className="font-mono text-xs font-semibold text-blue-400">
                          {s.studentId}
                        </div>
                      </td>
                      <td className="py-3 pr-3 font-mono text-xs text-muted-foreground">
                        <div>{s.contactNumber || "—"}</div>
                        <div className="text-[11px]">DOB: {s.dob || "—"}</div>
                      </td>
                      <td className="py-3 pr-3">
                        <span className="inline-block whitespace-nowrap rounded-full border border-blue-500/30 bg-blue-500/10 px-2.5 py-0.5 text-xs text-blue-400">
                          {categoryMap.get(s.categoryId)?.shortName || s.categoryId}
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-xs">{renderResult(s)}</td>
                      <td className="py-3 text-right whitespace-nowrap">
                        {renderActions(s)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </CardContent>
      </Card>

      {/* Add / Edit Student Modal */}
      {modalMode && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <Card className="w-full max-w-md rounded-2xl shadow-2xl">
            <CardHeader className="flex flex-row items-center justify-between border-b border-border/70 pb-3">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Plus className="h-4 w-4 text-blue-500" />
                {modalMode === "add" ? "Add Student" : "Edit Student"}
              </CardTitle>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>

            <CardContent className="pt-5">
              <form onSubmit={handleSave} className="grid gap-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="stu-id">Student ID</Label>
                    <Input
                      id="stu-id"
                      value={studentId}
                      onChange={(e) => setStudentId(e.target.value)}
                      placeholder="1220260001"
                      className="font-mono"
                      required
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="stu-pass">
                      {modalMode === "add" ? "Password" : "New Password (optional)"}
                    </Label>
                    <Input
                      id="stu-pass"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={modalMode === "add" ? "exam@123" : "Keep current"}
                      className="font-mono"
                      required={modalMode === "add"}
                    />
                  </div>
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="stu-name">Full Name</Label>
                  <Input
                    id="stu-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Student Full Name"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="stu-contact">Contact Number</Label>
                    <Input
                      id="stu-contact"
                      value={contactNumber}
                      onChange={(e) => setContactNumber(e.target.value)}
                      placeholder="9876543210"
                      className="font-mono"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="stu-dob">Date of Birth</Label>
                    <Input
                      id="stu-dob"
                      type="date"
                      value={dob}
                      onChange={(e) => setDob(e.target.value)}
                      className="font-mono"
                    />
                  </div>
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="stu-course">Course</Label>
                  <Select
                    id="stu-course"
                    value={categoryId}
                    onChange={setCategoryId}
                  >
                    {categories.map((c) => (
                      <Option key={c.id} value={c.id}>
                        {c.name}
                      </Option>
                    ))}
                  </Select>
                </div>

                {modalMode === "edit" && (
                  <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allowReattempt}
                      onChange={(e) => setAllowReattempt(e.target.checked)}
                      className="h-4 w-4 accent-blue-500"
                    />
                    <span>Allow student to re-attempt exam</span>
                  </label>
                )}

                {error && (
                  <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                    {error}
                  </p>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setModalMode(null)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={saving}
                    className="bg-blue-600 text-white hover:bg-blue-500"
                  >
                    {saving ? "Saving..." : "Save Student"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

