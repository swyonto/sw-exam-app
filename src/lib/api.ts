import type {
  AdminHealthStats,
  AdminOverview,
  AdminStudent,
  CategoryId,
  CourseCategory,
  ExamQuestion,
  ExamResult,
  OptionKey,
  StudentSession,
} from "@/types/exam";

export interface ActiveExamAttempt {
  attemptId: number;
  questions: ExamQuestion[];
  answers: Record<string, OptionKey>;
  markedIds: string[];
  remainingSeconds: number;
  elapsedSeconds: number;
}

export interface AuthResponse {
  user: StudentSession;
  activeAttempt?: ActiveExamAttempt | null;
  lockedResult?: ExamResult | null;
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
    ...init,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`) as Error & {
      status?: number;
      data?: unknown;
    };
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data as T;
}

export const api = {
  login(studentId: string, password: string) {
    return requestJson<AuthResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ studentId, password }),
    });
  },

  logout() {
    return requestJson<{ ok: boolean }>("/api/auth/logout", {
      method: "POST",
    });
  },

  me() {
    return requestJson<AuthResponse>("/api/auth/me");
  },

  startExam(fresh = false) {
    return requestJson<ActiveExamAttempt>("/api/exam/start", {
      method: "POST",
      body: JSON.stringify({ fresh }),
    });
  },

  saveProgress(answers: Record<string, OptionKey>, markedIds: string[]) {
    return requestJson<{ ok: boolean }>("/api/exam/progress", {
      method: "PATCH",
      body: JSON.stringify({ answers, markedIds }),
    });
  },

  submitExam(answers: Record<string, OptionKey>, autoSubmit = false) {
    return requestJson<{ result: ExamResult }>("/api/exam/submit", {
      method: "POST",
      body: JSON.stringify({ answers, autoSubmit }),
    });
  },

  admin: {
    overview() {
      return requestJson<AdminOverview>("/api/admin/overview");
    },

    health() {
      return requestJson<AdminHealthStats>("/api/admin/health");
    },

    updateCategory(
      id: CategoryId,
      payload: Partial<
        Pick<CourseCategory, "name" | "shortName" | "questionCount" | "durationMinutes">
      >
    ) {
      return requestJson<{ category: CourseCategory }>(
        `/api/admin/categories/${id}`,
        {
          method: "PATCH",
          body: JSON.stringify(payload),
        }
      );
    },

    createStudent(payload: {
      studentId: string;
      password: string;
      name: string;
      contactNumber: string;
      dob: string;
      categoryId: CategoryId;
    }) {
      return requestJson<{ student: AdminStudent }>("/api/admin/students", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },

    updateStudent(
      id: number,
      payload: {
        studentId?: string;
        password?: string;
        name?: string;
        contactNumber?: string;
        dob?: string;
        categoryId?: CategoryId;
        allowReattempt?: boolean;
      }
    ) {
      return requestJson<{ student: AdminStudent }>(`/api/admin/students/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
    },

    deleteStudent(id: number) {
      return requestJson<{ ok: boolean }>(`/api/admin/students/${id}`, {
        method: "DELETE",
      });
    },

    getQuestions(categoryId: CategoryId) {
      return requestJson<{ questions: ExamQuestion[] }>(
        `/api/admin/questions?categoryId=${encodeURIComponent(categoryId)}`
      );
    },

    createQuestion(payload: {
      categoryId: CategoryId;
      questionEn: string;
      questionHi: string;
      options: Record<OptionKey, string>;
      correctOption: OptionKey;
    }) {
      return requestJson<{ question: ExamQuestion }>("/api/admin/questions", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },

    updateQuestion(
      id: string,
      payload: {
        categoryId?: CategoryId;
        questionEn?: string;
        questionHi?: string;
        options?: Record<OptionKey, string>;
        correctOption?: OptionKey;
      }
    ) {
      return requestJson<{ question: ExamQuestion }>(
        `/api/admin/questions/${encodeURIComponent(id)}`,
        {
          method: "PATCH",
          body: JSON.stringify(payload),
        }
      );
    },

    deleteQuestion(id: string) {
      return requestJson<{ ok: boolean }>(
        `/api/admin/questions/${encodeURIComponent(id)}`,
        {
          method: "DELETE",
        }
      );
    },
  },
};
