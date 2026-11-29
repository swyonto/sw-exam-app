export type OptionKey = "A" | "B" | "C" | "D";

export type CategoryId = "graphic" | "coding";

export type GradeLabel =
  | "Excellent"
  | "Very Good"
  | "Well Good"
  | "Good"
  | "Poor";

export interface CourseCategory {
  id: CategoryId;
  name: string;
  shortName: string;
  questionCount: number;
  durationMinutes: number;
}

export interface StudentAccount {
  studentId: string;
  password: string;
  name: string;
  categoryId: CategoryId;
  isTrial?: boolean;
}

export interface StudentSession {
  id?: number;
  studentId: string;
  name: string;
  role?: "student" | "admin";
  categoryId: CategoryId;
  courseName: string;
  questionCount: number;
  durationMinutes: number;
  isTrial?: boolean;
}

export interface ExamQuestion {
  id: string;
  categoryId: CategoryId;
  questionEn: string;
  questionHi: string;
  options: Record<OptionKey, string>;
  /** Omitted by server during an active exam; populated after submission. */
  correctOption?: OptionKey;
}

export interface ExamResult {
  student: StudentSession;
  questions: ExamQuestion[];
  answers: Record<string, OptionKey>;
  correctCount: number;
  incorrectCount: number;
  totalQuestions: number;
  percentage: number;
  gradeLabel: GradeLabel;
  submittedAt: string;
  elapsedSeconds: number;
}

export interface StudentResultSummary {
  status: "in_progress" | "submitted" | "archived";
  percentage: number | null;
  gradeLabel: GradeLabel | null;
  correctCount: number | null;
  totalQuestions: number;
  attemptedCount: number;
  elapsedSeconds: number;
  submittedAt: string | null;
}

export interface AdminStudent {
  id: number;
  studentId: string;
  role: "student";
  name: string;
  contactNumber: string;
  dob: string;
  categoryId: CategoryId;
  allowReattempt: boolean;
  createdAt: string;
  result: StudentResultSummary | null;
}

export interface AdminResultRecord {
  id: number;
  userId: number;
  studentId: string;
  studentName: string;
  categoryId: CategoryId;
  correctCount: number;
  totalQuestions: number;
  percentage: number;
  gradeLabel: GradeLabel;
  startedAt: string;
  submittedAt: string;
}

export interface AdminOverview {
  categories: CourseCategory[];
  students: AdminStudent[];
  results: AdminResultRecord[];
  questionCounts: Record<CategoryId, number>;
}

export interface AdminHealthStats {
  status: string;
  storeMode: "postgres" | "memory";
  dbPingMs: number;
  nodeVersion: string;
  platform: string;
  uptimeSeconds: number;
  memory: {
    rssMb: number;
    heapUsedMb: number;
    heapTotalMb: number;
    systemTotalMb: number;
    systemFreeMb: number;
  };
  cpuCount: number;
  env: string;
  serverTime: string;
  counts: {
    students: number;
    questions: number;
    activeExams: number;
    submittedExams: number;
    categories: number;
  };
}
