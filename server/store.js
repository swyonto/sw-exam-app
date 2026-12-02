import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import pg from "pg";
import { hashPassword } from "./security.js";

const SEED_PATH = path.resolve(import.meta.dirname, "./seedData.json");
const SCHEMA_PATH = path.resolve(import.meta.dirname, "./schema.sql");

function loadSeedData() {
  return JSON.parse(fs.readFileSync(SEED_PATH, "utf8"));
}

function mapCategoryRow(row) {
  return {
    id: row.id,
    name: row.name,
    shortName: row.short_name,
    questionCount: Number(row.question_count),
    durationMinutes: Number(row.duration_minutes),
  };
}

function mapUserRow(row) {
  return {
    id: Number(row.id),
    studentId: row.student_id,
    passwordHash: row.password_hash,
    role: row.role,
    name: row.name,
    contactNumber: row.contact_number || "",
    dob: row.dob || "",
    categoryId: row.category_id,
    allowReattempt: Boolean(row.allow_reattempt),
    createdAt: row.created_at,
  };
}

function mapSafeStudent(row, resultRow = null) {
  const answersObj =
    resultRow?.answers && typeof resultRow.answers === "object"
      ? resultRow.answers
      : {};
  const attemptedCount = Object.keys(answersObj).length;
  const elapsedSeconds =
    resultRow?.started_at && resultRow?.submitted_at
      ? Math.max(
          0,
          Math.floor(
            (Date.parse(resultRow.submitted_at) -
              Date.parse(resultRow.started_at)) /
              1000
          )
        )
      : 0;

  return {
    id: Number(row.id),
    studentId: row.student_id ?? row.studentId,
    role: row.role,
    name: row.name,
    contactNumber: row.contact_number ?? row.contactNumber ?? "",
    dob: row.dob ?? "",
    categoryId: row.category_id ?? row.categoryId,
    allowReattempt: Boolean(row.allow_reattempt ?? row.allowReattempt),
    createdAt: row.created_at ?? row.createdAt,
    result: resultRow
      ? {
          status: resultRow.status,
          percentage:
            resultRow.percentage === null || resultRow.percentage === undefined
              ? null
              : Number(resultRow.percentage),
          gradeLabel: resultRow.grade_label ?? resultRow.gradeLabel ?? null,
          correctCount:
            resultRow.correct_count === null ||
            resultRow.correct_count === undefined
              ? null
              : Number(resultRow.correct_count),
          totalQuestions: Number(
            resultRow.total_questions ?? resultRow.totalQuestions ?? 0
          ),
          attemptedCount,
          elapsedSeconds,
          submittedAt: resultRow.submitted_at ?? resultRow.submittedAt ?? null,
        }
      : null,
  };
}

function mapQuestionRow(row) {
  return {
    id: row.id,
    categoryId: row.category_id,
    questionEn: row.question_en,
    questionHi: row.question_hi,
    options: {
      A: row.option_a,
      B: row.option_b,
      C: row.option_c,
      D: row.option_d,
    },
    correctOption: row.correct_option,
  };
}

function mapResultRow(row) {
  return {
    id: Number(row.id),
    userId: Number(row.user_id),
    categoryId: row.category_id,
    questionOrder: Array.isArray(row.question_order) ? row.question_order : [],
    answers: row.answers && typeof row.answers === "object" ? row.answers : {},
    markedIds: Array.isArray(row.marked_ids) ? row.marked_ids : [],
    correctCount:
      row.correct_count === null || row.correct_count === undefined
        ? null
        : Number(row.correct_count),
    totalQuestions: Number(row.total_questions),
    percentage:
      row.percentage === null || row.percentage === undefined
        ? null
        : Number(row.percentage),
    gradeLabel: row.grade_label,
    isTrial: Boolean(row.is_trial),
    status: row.status,
    startedAt: new Date(row.started_at).toISOString(),
    submittedAt: row.submitted_at
      ? new Date(row.submitted_at).toISOString()
      : null,
  };
}

function buildSystemHealth({ mode, dbPingMs, counts }) {
  const mem = process.memoryUsage();
  return {
    status: "ok",
    storeMode: mode,
    dbPingMs,
    nodeVersion: process.version,
    platform: `${os.type()} ${os.release()} (${os.arch()})`,
    uptimeSeconds: Math.floor(process.uptime()),
    memory: {
      rssMb: Math.round(mem.rss / 1024 / 1024),
      heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
      heapTotalMb: Math.round(mem.heapTotal / 1024 / 1024),
      systemTotalMb: Math.round(os.totalmem() / 1024 / 1024),
      systemFreeMb: Math.round(os.freemem() / 1024 / 1024),
    },
    cpuCount: os.cpus().length,
    env: process.env.NODE_ENV || "development",
    serverTime: new Date().toISOString(),
    counts,
  };
}

function buildPgSslConfig(databaseUrl) {
  if (databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1")) {
    return false;
  }
  const caCert = process.env.DATABASE_CA_CERT;
  if (caCert) {
    return { rejectUnauthorized: true, ca: caCert.replace(/\\n/g, "\n") };
  }
  // ponytail: Supabase Pooler chains require DATABASE_CA_CERT for strict CA verification; set PG_SSL_REJECT_UNAUTHORIZED=true when CA is in OS trust store.
  return {
    rejectUnauthorized: process.env.PG_SSL_REJECT_UNAUTHORIZED === "true",
  };
}

/**
 * Supabase PostgreSQL data store.
 */
async function createPostgresStore({ databaseUrl, adminId, adminPassword }) {
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    ssl: buildPgSslConfig(databaseUrl),
  });

  const schemaSql = fs.readFileSync(SCHEMA_PATH, "utf8");
  await pool.query(schemaSql);

  const seed = loadSeedData();

  for (const cat of Object.values(seed.categories)) {
    await pool.query(
      `INSERT INTO categories (id, name, short_name, question_count, duration_minutes)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (id) DO NOTHING`,
      [cat.id, cat.name, cat.shortName, cat.questionCount, cat.durationMinutes]
    );
  }

  const adminHash = hashPassword(adminPassword);
  await pool.query(
    `INSERT INTO users (student_id, password_hash, role, name, category_id, allow_reattempt)
     VALUES ($1, $2, 'admin', 'Admin (Trial Mode)', 'coding', TRUE)
     ON CONFLICT (student_id) DO UPDATE SET password_hash = EXCLUDED.password_hash, role = 'admin', category_id = EXCLUDED.category_id`,
    [adminId, adminHash]
  );

  const studentCountRes = await pool.query(
    `SELECT COUNT(*)::int AS cnt FROM users WHERE role = 'student'`
  );
  if (studentCountRes.rows[0].cnt === 0) {
    for (const s of seed.students) {
      if (s.isTrial) continue;
      await pool.query(
        `INSERT INTO users (student_id, password_hash, role, name, contact_number, dob, category_id)
         VALUES ($1, $2, 'student', $3, $4, $5, $6)
         ON CONFLICT (student_id) DO NOTHING`,
        [
          s.studentId,
          hashPassword(s.password),
          s.name,
          s.contactNumber || "",
          s.dob || "",
          s.categoryId,
        ]
      );
    }
  }

  const qCountRes = await pool.query(
    `SELECT COUNT(*)::int AS cnt FROM questions`
  );
  if (qCountRes.rows[0].cnt === 0) {
    const allQuestions = [
      ...seed.questions.graphic,
      ...seed.questions.coding,
    ];
    for (const q of allQuestions) {
      await pool.query(
        `INSERT INTO questions (id, category_id, question_en, question_hi, option_a, option_b, option_c, option_d, correct_option)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (id) DO NOTHING`,
        [
          q.id,
          q.categoryId,
          q.questionEn,
          q.questionHi,
          q.options.A,
          q.options.B,
          q.options.C,
          q.options.D,
          q.correctOption,
        ]
      );
    }
  }

  return {
    mode: "postgres",

    async close() {
      await pool.end();
    },

    async findUserByStudentId(studentId) {
      const res = await pool.query(
        `SELECT * FROM users WHERE LOWER(student_id) = LOWER($1) LIMIT 1`,
        [studentId]
      );
      return res.rows[0] ? mapUserRow(res.rows[0]) : null;
    },

    async findUserById(id) {
      const res = await pool.query(
        `SELECT * FROM users WHERE id = $1 LIMIT 1`,
        [id]
      );
      return res.rows[0] ? mapUserRow(res.rows[0]) : null;
    },

    async listCategories() {
      const res = await pool.query(`SELECT * FROM categories ORDER BY id`);
      return res.rows.map(mapCategoryRow);
    },

    async getCategoryById(id) {
      const res = await pool.query(
        `SELECT * FROM categories WHERE id = $1 LIMIT 1`,
        [id]
      );
      return res.rows[0] ? mapCategoryRow(res.rows[0]) : null;
    },

    async updateCategory(
      id,
      { name, shortName, questionCount, durationMinutes }
    ) {
      const existing = await this.getCategoryById(id);
      if (!existing) return null;
      const res = await pool.query(
        `UPDATE categories
         SET name = $1, short_name = $2, question_count = $3, duration_minutes = $4
         WHERE id = $5
         RETURNING *`,
        [
          name ?? existing.name,
          shortName ?? existing.shortName,
          questionCount ?? existing.questionCount,
          durationMinutes ?? existing.durationMinutes,
          id,
        ]
      );
      return res.rows[0] ? mapCategoryRow(res.rows[0]) : null;
    },

    async getQuestionsByCategory(categoryId) {
      const res = await pool.query(
        `SELECT * FROM questions WHERE category_id = $1 ORDER BY id`,
        [categoryId]
      );
      return res.rows.map(mapQuestionRow);
    },

    async getQuestionsByIds(ids) {
      if (!ids || ids.length === 0) return [];
      const res = await pool.query(
        `SELECT * FROM questions WHERE id = ANY($1::text[])`,
        [ids]
      );
      const byId = new Map(res.rows.map((r) => [r.id, mapQuestionRow(r)]));
      return ids.map((id) => byId.get(id)).filter(Boolean);
    },

    async getActiveAttemptForUser(userId) {
      const res = await pool.query(
        `SELECT * FROM results WHERE user_id = $1 AND status = 'in_progress' ORDER BY id DESC LIMIT 1`,
        [userId]
      );
      return res.rows[0] ? mapResultRow(res.rows[0]) : null;
    },

    async getLatestSubmittedForUser(userId) {
      const res = await pool.query(
        `SELECT * FROM results WHERE user_id = $1 AND status = 'submitted' ORDER BY id DESC LIMIT 1`,
        [userId]
      );
      return res.rows[0] ? mapResultRow(res.rows[0]) : null;
    },

    async createAttempt({
      userId,
      categoryId,
      questionOrder,
      totalQuestions,
      isTrial,
    }) {
      const startedAt = new Date().toISOString();
      const res = await pool.query(
        `INSERT INTO results (user_id, category_id, question_order, total_questions, is_trial, status, started_at)
         VALUES ($1, $2, $3::jsonb, $4, $5, 'in_progress', $6)
         RETURNING *`,
        [
          userId,
          categoryId,
          JSON.stringify(questionOrder),
          totalQuestions,
          Boolean(isTrial),
          startedAt,
        ]
      );
      return mapResultRow(res.rows[0]);
    },

    async archiveUserAttempts(userId) {
      await pool.query(
        `UPDATE results SET status = 'archived' WHERE user_id = $1 AND status IN ('in_progress', 'submitted')`,
        [userId]
      );
    },

    async consumeReattemptFlag(userId) {
      await pool.query(
        `UPDATE users SET allow_reattempt = FALSE WHERE id = $1`,
        [userId]
      );
    },

    async updateAttemptProgress({ attemptId, userId, answers, markedIds }) {
      const res = await pool.query(
        `UPDATE results
         SET answers = $1::jsonb, marked_ids = $2::jsonb
         WHERE id = $3 AND user_id = $4 AND status = 'in_progress'
         RETURNING *`,
        [
          JSON.stringify(answers),
          JSON.stringify(markedIds),
          attemptId,
          userId,
        ]
      );
      return res.rows[0] ? mapResultRow(res.rows[0]) : null;
    },

    async submitAttempt({
      attemptId,
      userId,
      answers,
      correctCount,
      totalQuestions,
      percentage,
      gradeLabel,
    }) {
      const submittedAt = new Date().toISOString();
      const res = await pool.query(
        `UPDATE results
         SET answers = $1::jsonb,
             correct_count = $2,
             total_questions = $3,
             percentage = $4,
             grade_label = $5,
             status = 'submitted',
             submitted_at = $8
         WHERE id = $6 AND user_id = $7 AND status = 'in_progress'
         RETURNING *`,
        [
          JSON.stringify(answers),
          correctCount,
          totalQuestions,
          percentage,
          gradeLabel,
          attemptId,
          userId,
          submittedAt,
        ]
      );
      return res.rows[0] ? mapResultRow(res.rows[0]) : null;
    },

    async listStudents() {
      const [usersRes, resultsRes] = await Promise.all([
        pool.query(
          `SELECT id, student_id, role, name, contact_number, dob, category_id, allow_reattempt, created_at
           FROM users WHERE role = 'student' ORDER BY id DESC`
        ),
        pool.query(
          `SELECT DISTINCT ON (user_id) *
           FROM results
           WHERE status IN ('submitted', 'in_progress')
           ORDER BY user_id, CASE WHEN status = 'submitted' THEN 0 ELSE 1 END, id DESC`
        ),
      ]);
      const resultByUser = new Map(
        resultsRes.rows.map((r) => [Number(r.user_id), r])
      );
      return usersRes.rows.map((r) =>
        mapSafeStudent(r, resultByUser.get(Number(r.id)) || null)
      );
    },

    async createStudent({
      studentId,
      password,
      name,
      contactNumber = "",
      dob = "",
      categoryId,
    }) {
      const res = await pool.query(
        `INSERT INTO users (student_id, password_hash, role, name, contact_number, dob, category_id)
         VALUES ($1, $2, 'student', $3, $4, $5, $6)
         RETURNING id, student_id, role, name, contact_number, dob, category_id, allow_reattempt, created_at`,
        [studentId, hashPassword(password), name, contactNumber, dob, categoryId]
      );
      return mapSafeStudent(res.rows[0]);
    },

    async updateStudent(
      id,
      { studentId, password, name, contactNumber, dob, categoryId, allowReattempt }
    ) {
      const existing = await this.findUserById(id);
      if (!existing || existing.role !== "student") return null;

      const nextHash = password ? hashPassword(password) : existing.passwordHash;
      const res = await pool.query(
        `UPDATE users
         SET student_id = $1,
             password_hash = $2,
             name = $3,
             contact_number = $4,
             dob = $5,
             category_id = $6,
             allow_reattempt = $7
         WHERE id = $8 AND role = 'student'
         RETURNING id, student_id, role, name, contact_number, dob, category_id, allow_reattempt, created_at`,
        [
          studentId ?? existing.studentId,
          nextHash,
          name ?? existing.name,
          contactNumber ?? existing.contactNumber,
          dob ?? existing.dob,
          categoryId ?? existing.categoryId,
          allowReattempt !== undefined
            ? Boolean(allowReattempt)
            : existing.allowReattempt,
          id,
        ]
      );
      if (!res.rows[0]) return null;
      const latestRes = await pool.query(
        `SELECT * FROM results WHERE user_id = $1 AND status IN ('submitted', 'in_progress') ORDER BY id DESC LIMIT 1`,
        [id]
      );
      return mapSafeStudent(res.rows[0], latestRes.rows[0] || null);
    },

    async deleteStudent(id) {
      const res = await pool.query(
        `DELETE FROM users WHERE id = $1 AND role = 'student'`,
        [id]
      );
      return res.rowCount > 0;
    },

    async createQuestion({
      id,
      categoryId,
      questionEn,
      questionHi,
      options,
      correctOption,
    }) {
      const qId = id || `${categoryId}-${Date.now()}`;
      const res = await pool.query(
        `INSERT INTO questions (id, category_id, question_en, question_hi, option_a, option_b, option_c, option_d, correct_option)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING *`,
        [
          qId,
          categoryId,
          questionEn,
          questionHi,
          options.A,
          options.B,
          options.C,
          options.D,
          correctOption,
        ]
      );
      return mapQuestionRow(res.rows[0]);
    },

    async updateQuestion(
      id,
      { categoryId, questionEn, questionHi, options, correctOption }
    ) {
      const existingRes = await pool.query(
        `SELECT * FROM questions WHERE id = $1 LIMIT 1`,
        [id]
      );
      if (!existingRes.rows[0]) return null;
      const cur = mapQuestionRow(existingRes.rows[0]);
      const nextOpts = options ? { ...cur.options, ...options } : cur.options;

      const res = await pool.query(
        `UPDATE questions
         SET category_id = $1,
             question_en = $2,
             question_hi = $3,
             option_a = $4,
             option_b = $5,
             option_c = $6,
             option_d = $7,
             correct_option = $8
         WHERE id = $9
         RETURNING *`,
        [
          categoryId ?? cur.categoryId,
          questionEn ?? cur.questionEn,
          questionHi ?? cur.questionHi,
          nextOpts.A,
          nextOpts.B,
          nextOpts.C,
          nextOpts.D,
          correctOption ?? cur.correctOption,
          id,
        ]
      );
      return res.rows[0] ? mapQuestionRow(res.rows[0]) : null;
    },

    async deleteQuestion(id) {
      const res = await pool.query(`DELETE FROM questions WHERE id = $1`, [id]);
      return res.rowCount > 0;
    },

    async listResults() {
      const res = await pool.query(
        `SELECT r.*, u.student_id, u.name AS student_name
         FROM results r
         JOIN users u ON u.id = r.user_id
         WHERE r.status = 'submitted' AND r.is_trial = FALSE
         ORDER BY r.submitted_at DESC`
      );
      return res.rows.map((r) => ({
        ...mapResultRow(r),
        studentId: r.student_id,
        studentName: r.student_name,
      }));
    },

    async getHealthStats() {
      const t0 = performance.now();
      await pool.query("SELECT 1");
      const dbPingMs = Math.round(performance.now() - t0);

      const [studentsRes, questionsRes, activeRes, submittedRes, catsRes] =
        await Promise.all([
          pool.query(`SELECT COUNT(*)::int AS cnt FROM users WHERE role = 'student'`),
          pool.query(`SELECT COUNT(*)::int AS cnt FROM questions`),
          pool.query(`SELECT COUNT(*)::int AS cnt FROM results WHERE status = 'in_progress'`),
          pool.query(`SELECT COUNT(*)::int AS cnt FROM results WHERE status = 'submitted' AND is_trial = FALSE`),
          pool.query(`SELECT COUNT(*)::int AS cnt FROM categories`),
        ]);

      return buildSystemHealth({
        mode: "postgres",
        dbPingMs,
        counts: {
          students: studentsRes.rows[0].cnt,
          questions: questionsRes.rows[0].cnt,
          activeExams: activeRes.rows[0].cnt,
          submittedExams: submittedRes.rows[0].cnt,
          categories: catsRes.rows[0].cnt,
        },
      });
    },
  };
}

/**
 * In-memory store for local development/tests when DATABASE_URL is blank.
 * ponytail: In-memory store loses data on process restart; configure DATABASE_URL for Supabase persistence.
 */
function createMemoryStore({ adminId, adminPassword }) {
  const seed = loadSeedData();
  const categories = structuredClone(seed.categories);
  const questions = [
    ...structuredClone(seed.questions.graphic),
    ...structuredClone(seed.questions.coding),
  ];

  let nextUserId = 1;
  const users = [
    {
      id: nextUserId++,
      studentId: adminId,
      passwordHash: hashPassword(adminPassword),
      role: "admin",
      name: "Admin (Trial Mode)",
      contactNumber: "",
      dob: "",
      categoryId: "coding",
      allowReattempt: true,
      createdAt: new Date().toISOString(),
    },
    ...seed.students
      .filter((s) => !s.isTrial)
      .map((s) => ({
        id: nextUserId++,
        studentId: s.studentId,
        passwordHash: hashPassword(s.password),
        role: "student",
        name: s.name,
        contactNumber: s.contactNumber || "",
        dob: s.dob || "",
        categoryId: s.categoryId,
        allowReattempt: false,
        createdAt: new Date().toISOString(),
      })),
  ];

  let nextResultId = 1;
  const results = [];

  function findLatestStudentResult(userId) {
    let fallbackActive = null;
    for (let i = results.length - 1; i >= 0; i--) {
      const r = results[i];
      if (r.userId !== userId) continue;
      if (r.status === "submitted") return r;
      if (r.status === "in_progress" && !fallbackActive) fallbackActive = r;
    }
    return fallbackActive;
  }

  return {
    mode: "memory",

    async close() {},

    async findUserByStudentId(studentId) {
      return (
        users.find(
          (u) => u.studentId.toLowerCase() === String(studentId).toLowerCase()
        ) || null
      );
    },

    async findUserById(id) {
      return users.find((u) => u.id === Number(id)) || null;
    },

    async listCategories() {
      return Object.values(categories);
    },

    async getCategoryById(id) {
      return categories[id] || null;
    },

    async updateCategory(
      id,
      { name, shortName, questionCount, durationMinutes }
    ) {
      const cat = categories[id];
      if (!cat) return null;
      if (name !== undefined) cat.name = name;
      if (shortName !== undefined) cat.shortName = shortName;
      if (questionCount !== undefined) cat.questionCount = Number(questionCount);
      if (durationMinutes !== undefined)
        cat.durationMinutes = Number(durationMinutes);
      return cat;
    },

    async getQuestionsByCategory(categoryId) {
      return questions.filter((q) => q.categoryId === categoryId);
    },

    async getQuestionsByIds(ids) {
      const byId = new Map(questions.map((q) => [q.id, q]));
      return ids.map((id) => byId.get(id)).filter(Boolean);
    },

    async getActiveAttemptForUser(userId) {
      for (let i = results.length - 1; i >= 0; i--) {
        if (results[i].userId === userId && results[i].status === "in_progress") {
          return results[i];
        }
      }
      return null;
    },

    async getLatestSubmittedForUser(userId) {
      for (let i = results.length - 1; i >= 0; i--) {
        if (results[i].userId === userId && results[i].status === "submitted") {
          return results[i];
        }
      }
      return null;
    },

    async createAttempt({
      userId,
      categoryId,
      questionOrder,
      totalQuestions,
      isTrial,
    }) {
      const existingActive = results.find(
        (r) => r.userId === userId && r.status === "in_progress"
      );
      if (existingActive) {
        const err = new Error("Active attempt already exists");
        err.code = "23505";
        throw err;
      }
      const row = {
        id: nextResultId++,
        userId,
        categoryId,
        questionOrder,
        answers: {},
        markedIds: [],
        correctCount: null,
        totalQuestions,
        percentage: null,
        gradeLabel: null,
        isTrial: Boolean(isTrial),
        status: "in_progress",
        startedAt: new Date().toISOString(),
        submittedAt: null,
      };
      results.push(row);
      return row;
    },

    async archiveUserAttempts(userId) {
      for (const r of results) {
        if (
          r.userId === userId &&
          (r.status === "in_progress" || r.status === "submitted")
        ) {
          r.status = "archived";
        }
      }
    },

    async consumeReattemptFlag(userId) {
      const user = users.find((u) => u.id === userId);
      if (user) user.allowReattempt = false;
    },

    async updateAttemptProgress({ attemptId, userId, answers, markedIds }) {
      const row = results.find(
        (r) =>
          r.id === attemptId &&
          r.userId === userId &&
          r.status === "in_progress"
      );
      if (!row) return null;
      row.answers = answers;
      row.markedIds = markedIds;
      return row;
    },

    async submitAttempt({
      attemptId,
      userId,
      answers,
      correctCount,
      totalQuestions,
      percentage,
      gradeLabel,
    }) {
      const row = results.find(
        (r) =>
          r.id === attemptId &&
          r.userId === userId &&
          r.status === "in_progress"
      );
      if (!row) return null;
      row.answers = answers;
      row.correctCount = correctCount;
      row.totalQuestions = totalQuestions;
      row.percentage = percentage;
      row.gradeLabel = gradeLabel;
      row.status = "submitted";
      row.submittedAt = new Date().toISOString();
      return row;
    },

    async listStudents() {
      return users
        .filter((u) => u.role === "student")
        .map((u) => mapSafeStudent(u, findLatestStudentResult(u.id)))
        .reverse();
    },

    async createStudent({
      studentId,
      password,
      name,
      contactNumber = "",
      dob = "",
      categoryId,
    }) {
      if (await this.findUserByStudentId(studentId)) {
        const err = new Error("Student ID already exists");
        err.code = "23505";
        throw err;
      }
      const user = {
        id: nextUserId++,
        studentId,
        passwordHash: hashPassword(password),
        role: "student",
        name,
        contactNumber,
        dob,
        categoryId,
        allowReattempt: false,
        createdAt: new Date().toISOString(),
      };
      users.push(user);
      return mapSafeStudent(user);
    },

    async updateStudent(
      id,
      { studentId, password, name, contactNumber, dob, categoryId, allowReattempt }
    ) {
      const user = users.find((u) => u.id === Number(id) && u.role === "student");
      if (!user) return null;
      if (studentId !== undefined) {
        const dup = users.find(
          (u) =>
            u.id !== user.id &&
            u.studentId.toLowerCase() === String(studentId).toLowerCase()
        );
        if (dup) {
          const err = new Error("Student ID already exists");
          err.code = "23505";
          throw err;
        }
        user.studentId = studentId;
      }
      if (password) user.passwordHash = hashPassword(password);
      if (name !== undefined) user.name = name;
      if (contactNumber !== undefined) user.contactNumber = contactNumber;
      if (dob !== undefined) user.dob = dob;
      if (categoryId !== undefined) user.categoryId = categoryId;
      if (allowReattempt !== undefined) user.allowReattempt = Boolean(allowReattempt);
      return mapSafeStudent(user, findLatestStudentResult(user.id));
    },

    async deleteStudent(id) {
      const numId = Number(id);
      const idx = users.findIndex(
        (u) => u.id === numId && u.role === "student"
      );
      if (idx === -1) return false;
      users.splice(idx, 1);
      for (let i = results.length - 1; i >= 0; i--) {
        if (results[i].userId === numId) results.splice(i, 1);
      }
      return true;
    },

    async createQuestion({
      id,
      categoryId,
      questionEn,
      questionHi,
      options,
      correctOption,
    }) {
      const q = {
        id: id || `${categoryId}-${Date.now()}`,
        categoryId,
        questionEn,
        questionHi,
        options,
        correctOption,
      };
      questions.push(q);
      return q;
    },

    async updateQuestion(
      id,
      { categoryId, questionEn, questionHi, options, correctOption }
    ) {
      const q = questions.find((x) => x.id === id);
      if (!q) return null;
      if (categoryId !== undefined) q.categoryId = categoryId;
      if (questionEn !== undefined) q.questionEn = questionEn;
      if (questionHi !== undefined) q.questionHi = questionHi;
      if (options) q.options = { ...q.options, ...options };
      if (correctOption !== undefined) q.correctOption = correctOption;
      return q;
    },

    async deleteQuestion(id) {
      const idx = questions.findIndex((q) => q.id === id);
      if (idx === -1) return false;
      questions.splice(idx, 1);
      return true;
    },

    async listResults() {
      return results
        .filter(
          (r) =>
            r.status === "submitted" &&
            !r.isTrial &&
            users.some((x) => x.id === r.userId)
        )
        .map((r) => {
          const u = users.find((x) => x.id === r.userId);
          return {
            ...r,
            studentId: u?.studentId || "",
            studentName: u?.name || "",
          };
        })
        .reverse();
    },

    async getHealthStats() {
      return buildSystemHealth({
        mode: "memory",
        dbPingMs: 0,
        counts: {
          students: users.filter((u) => u.role === "student").length,
          questions: questions.length,
          activeExams: results.filter((r) => r.status === "in_progress").length,
          submittedExams: results.filter(
            (r) => r.status === "submitted" && !r.isTrial
          ).length,
          categories: Object.keys(categories).length,
        },
      });
    },
  };
}

export async function createStore({ databaseUrl, adminId, adminPassword }) {
  if (databaseUrl && databaseUrl.trim().length > 0) {
    return createPostgresStore({
      databaseUrl: databaseUrl.trim(),
      adminId,
      adminPassword,
    });
  }
  return createMemoryStore({ adminId, adminPassword });
}
