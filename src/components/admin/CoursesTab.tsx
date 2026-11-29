import * as React from "react";
import {
  BookOpen,
  Clock,
  Edit2,
  FileQuestion,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import type {
  CategoryId,
  CourseCategory,
  ExamQuestion,
  OptionKey,
} from "@/types/exam";
import { cn } from "@/lib/utils";

interface CoursesTabProps {
  categories: CourseCategory[];
  questionCounts: Record<CategoryId, number>;
  onRefreshOverview: () => Promise<void>;
}

const OPTION_KEYS: OptionKey[] = ["A", "B", "C", "D"];

export function CoursesTab({
  categories,
  questionCounts,
  onRefreshOverview,
}: CoursesTabProps) {
  const [selectedCourseId, setSelectedCourseId] = React.useState<CategoryId>(
    categories[0]?.id || "graphic"
  );
  const [questions, setQuestions] = React.useState<ExamQuestion[]>([]);
  const [loadingQs, setLoadingQs] = React.useState(false);
  const [search, setSearch] = React.useState("");

  // Edit Course Modal
  const [editingCourse, setEditingCourse] =
    React.useState<CourseCategory | null>(null);
  const [courseName, setCourseName] = React.useState("");
  const [shortName, setShortName] = React.useState("");
  const [durationMinutes, setDurationMinutes] = React.useState(30);
  const [questionCount, setQuestionCount] = React.useState(25);
  const [savingCourse, setSavingCourse] = React.useState(false);

  // Add/Edit Question Modal
  const [qModalMode, setQModalMode] = React.useState<"add" | "edit" | null>(
    null
  );
  const [editingQ, setEditingQ] = React.useState<ExamQuestion | null>(null);
  const [qEn, setQEn] = React.useState("");
  const [qHi, setQHi] = React.useState("");
  const [optA, setOptA] = React.useState("");
  const [optB, setOptB] = React.useState("");
  const [optC, setOptC] = React.useState("");
  const [optD, setOptD] = React.useState("");
  const [correctOpt, setCorrectOpt] = React.useState<OptionKey>("A");
  const [savingQ, setSavingQ] = React.useState(false);

  const loadQuestions = React.useCallback(async (catId: CategoryId) => {
    setLoadingQs(true);
    try {
      const res = await api.admin.getQuestions(catId);
      setQuestions(res.questions);
    } finally {
      setLoadingQs(false);
    }
  }, []);

  React.useEffect(() => {
    void loadQuestions(selectedCourseId);
  }, [selectedCourseId, loadQuestions]);

  const filteredQuestions = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return questions;
    return questions.filter(
      (item) =>
        item.questionEn.toLowerCase().includes(q) ||
        item.questionHi.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q)
    );
  }, [questions, search]);

  const openEditCourse = (c: CourseCategory) => {
    setEditingCourse(c);
    setCourseName(c.name);
    setShortName(c.shortName);
    setDurationMinutes(c.durationMinutes);
    setQuestionCount(c.questionCount);
  };

  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCourse) return;
    setSavingCourse(true);
    try {
      await api.admin.updateCategory(editingCourse.id, {
        name: courseName.trim(),
        shortName: shortName.trim(),
        durationMinutes: Number(durationMinutes),
        questionCount: Number(questionCount),
      });
      await onRefreshOverview();
      setEditingCourse(null);
    } finally {
      setSavingCourse(false);
    }
  };

  const openAddQuestion = () => {
    setEditingQ(null);
    setQEn("");
    setQHi("");
    setOptA("");
    setOptB("");
    setOptC("");
    setOptD("");
    setCorrectOpt("A");
    setQModalMode("add");
  };

  const openEditQuestion = (item: ExamQuestion) => {
    setEditingQ(item);
    setQEn(item.questionEn);
    setQHi(item.questionHi);
    setOptA(item.options.A);
    setOptB(item.options.B);
    setOptC(item.options.C);
    setOptD(item.options.D);
    setCorrectOpt(item.correctOption || "A");
    setQModalMode("edit");
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingQ(true);
    try {
      const payload = {
        categoryId: selectedCourseId,
        questionEn: qEn.trim(),
        questionHi: qHi.trim(),
        options: {
          A: optA.trim(),
          B: optB.trim(),
          C: optC.trim(),
          D: optD.trim(),
        },
        correctOption: correctOpt,
      };
      if (qModalMode === "add") {
        await api.admin.createQuestion(payload);
      } else if (qModalMode === "edit" && editingQ) {
        await api.admin.updateQuestion(editingQ.id, payload);
      }
      await Promise.all([loadQuestions(selectedCourseId), onRefreshOverview()]);
      setQModalMode(null);
    } finally {
      setSavingQ(false);
    }
  };

  const handleDeleteQuestion = async (item: ExamQuestion) => {
    if (!window.confirm(`Delete question ${item.id}?`)) return;
    await api.admin.deleteQuestion(item.id);
    await Promise.all([loadQuestions(selectedCourseId), onRefreshOverview()]);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
          Courses &amp; Question Bank
        </h1>
        <p className="text-sm text-muted-foreground">
          Edit course name, exam duration, question draw count, and add/edit/delete
          bilingual questions.
        </p>
      </div>

      {/* Course Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {categories.map((cat) => {
          const active = selectedCourseId === cat.id;
          return (
            <Card
              key={cat.id}
              onClick={() => setSelectedCourseId(cat.id)}
              className={cn(
                "rounded-2xl transition-all cursor-pointer",
                active
                  ? "border-blue-500 ring-1 ring-blue-500/60"
                  : "hover:border-foreground/30"
              )}
            >
              <CardHeader className="flex flex-row items-start justify-between gap-2 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-blue-500" />
                    <CardTitle className="text-base">{cat.shortName}</CardTitle>
                  </div>
                  <CardDescription className="mt-1 text-xs">
                    {cat.name}
                  </CardDescription>
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={(e) => {
                    e.stopPropagation();
                    openEditCourse(cat);
                  }}
                  className="h-8 gap-1 px-2.5 text-xs"
                >
                  <Edit2 className="h-3 w-3" />
                  Edit
                </Button>
              </CardHeader>

              <CardContent className="grid grid-cols-3 gap-2 pt-1 font-mono text-xs">
                <div className="rounded-lg border border-border/70 bg-background/50 px-3 py-2">
                  <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                    <Clock className="h-3 w-3 text-blue-400" />
                    Time
                  </div>
                  <div className="mt-0.5 font-semibold">
                    {cat.durationMinutes} min
                  </div>
                </div>

                <div className="rounded-lg border border-border/70 bg-background/50 px-3 py-2">
                  <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                    <FileQuestion className="h-3 w-3 text-sky-400" />
                    Exam Draw
                  </div>
                  <div className="mt-0.5 font-semibold">
                    {cat.questionCount} Qs
                  </div>
                </div>

                <div className="rounded-lg border border-border/70 bg-background/50 px-3 py-2">
                  <div className="text-[10px] text-muted-foreground">
                    In Bank
                  </div>
                  <div className="mt-0.5 font-semibold text-blue-400">
                    {questionCounts[cat.id] ?? 0} Qs
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Question List for Selected Course */}
      <Card className="rounded-2xl">
        <CardHeader className="flex flex-col gap-3 border-b border-border/70 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-lg">
              Questions (
              {categories.find((c) => c.id === selectedCourseId)?.shortName})
            </CardTitle>
            <CardDescription>
              Showing {filteredQuestions.length} of {questions.length} questions
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-56">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search questions..."
                className="h-9 pl-8 text-xs"
              />
            </div>

            <Button
              type="button"
              size="sm"
              onClick={openAddQuestion}
              className="bg-blue-600 text-white hover:bg-blue-500"
            >
              <Plus className="h-4 w-4" />
              Add Question
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-3 pt-4">
          {loadingQs ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Loading questions...
            </p>
          ) : filteredQuestions.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No questions found.
            </p>
          ) : (
            filteredQuestions.map((item, idx) => (
              <div
                key={item.id}
                className="rounded-xl border border-border/80 bg-background/50 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="rounded border border-blue-500/35 bg-blue-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-blue-400">
                        #{idx + 1} · {item.id}
                      </span>
                      <span className="rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-400">
                        Answer: {item.correctOption}
                      </span>
                    </div>
                    <p className="pt-1 text-sm font-medium text-foreground">
                      {item.questionEn}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {item.questionHi}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => openEditQuestion(item)}
                      className="h-8 px-2"
                      aria-label={`Edit ${item.id}`}
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleDeleteQuestion(item)}
                      className="h-8 px-2 text-destructive hover:bg-destructive/15"
                      aria-label={`Delete ${item.id}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
                  {OPTION_KEYS.map((k) => (
                    <div
                      key={k}
                      className={cn(
                        "rounded-md border px-2.5 py-1.5 text-xs",
                        item.correctOption === k
                          ? "border-emerald-500/40 bg-emerald-500/10 text-foreground"
                          : "border-border/60 bg-card/40 text-muted-foreground"
                      )}
                    >
                      <span className="mr-1.5 font-mono font-bold">{k}.</span>
                      {item.options[k]}
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Edit Course Modal */}
      {editingCourse && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <Card className="w-full max-w-md rounded-2xl shadow-2xl">
            <CardHeader className="flex flex-row items-center justify-between border-b border-border/70 pb-3">
              <CardTitle className="text-lg">Edit Course Settings</CardTitle>
              <button
                type="button"
                onClick={() => setEditingCourse(null)}
                className="text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <CardContent className="pt-5">
              <form onSubmit={handleSaveCourse} className="grid gap-3.5">
                <div className="grid gap-1.5">
                  <Label htmlFor="cat-name">Full Course Name</Label>
                  <Input
                    id="cat-name"
                    value={courseName}
                    onChange={(e) => setCourseName(e.target.value)}
                    required
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="cat-short">Short Name</Label>
                  <Input
                    id="cat-short"
                    value={shortName}
                    onChange={(e) => setShortName(e.target.value)}
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="cat-time">Duration (minutes)</Label>
                    <Input
                      id="cat-time"
                      type="number"
                      min={1}
                      value={durationMinutes}
                      onChange={(e) =>
                        setDurationMinutes(Number(e.target.value))
                      }
                      className="font-mono"
                      required
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="cat-qcount">Exam Question Draw</Label>
                    <Input
                      id="cat-qcount"
                      type="number"
                      min={1}
                      value={questionCount}
                      onChange={(e) => setQuestionCount(Number(e.target.value))}
                      className="font-mono"
                      required
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setEditingCourse(null)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={savingCourse}
                    className="bg-blue-600 text-white hover:bg-blue-500"
                  >
                    {savingCourse ? "Saving..." : "Save Course"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Add / Edit Question Modal */}
      {qModalMode && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <Card className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl shadow-2xl">
            <CardHeader className="flex flex-row items-center justify-between border-b border-border/70 pb-3">
              <CardTitle className="text-lg">
                {qModalMode === "add" ? "Add Question" : "Edit Question"}
              </CardTitle>
              <button
                type="button"
                onClick={() => setQModalMode(null)}
                className="text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <CardContent className="pt-5">
              <form onSubmit={handleSaveQuestion} className="grid gap-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="q-en">Question (English)</Label>
                  <Input
                    id="q-en"
                    value={qEn}
                    onChange={(e) => setQEn(e.target.value)}
                    required
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="q-hi">Question (Hindi)</Label>
                  <Input
                    id="q-hi"
                    value={qHi}
                    onChange={(e) => setQHi(e.target.value)}
                    required
                  />
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="grid gap-1">
                    <Label htmlFor="opt-a">Option A</Label>
                    <Input
                      id="opt-a"
                      value={optA}
                      onChange={(e) => setOptA(e.target.value)}
                      required
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label htmlFor="opt-b">Option B</Label>
                    <Input
                      id="opt-b"
                      value={optB}
                      onChange={(e) => setOptB(e.target.value)}
                      required
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label htmlFor="opt-c">Option C</Label>
                    <Input
                      id="opt-c"
                      value={optC}
                      onChange={(e) => setOptC(e.target.value)}
                      required
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label htmlFor="opt-d">Option D</Label>
                    <Input
                      id="opt-d"
                      value={optD}
                      onChange={(e) => setOptD(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="q-ans">Correct Option</Label>
                  <select
                    id="q-ans"
                    value={correctOpt}
                    onChange={(e) => setCorrectOpt(e.target.value as OptionKey)}
                    className="h-10 w-full rounded-md border border-input bg-background px-3 font-mono text-sm text-foreground"
                  >
                    {OPTION_KEYS.map((k) => (
                      <option key={k} value={k}>
                        Option {k}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setQModalMode(null)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={savingQ}
                    className="bg-blue-600 text-white hover:bg-blue-500"
                  >
                    {savingQ ? "Saving..." : "Save Question"}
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

