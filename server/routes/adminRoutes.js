import express from "express";
import { VALID_OPTIONS } from "../utils/examFormatters.js";

function parsePositiveInt(raw, { min = 1, max = 1000 } = {}) {
  const num = Number(raw);
  return Number.isInteger(num) && num >= min && num <= max ? num : null;
}

function nonEmptyString(raw) {
  return typeof raw === "string" && raw.trim().length > 0 ? raw.trim() : null;
}

export function createAdminRouter({ store, requireAuth, requireAdmin }) {
  const router = express.Router();
  router.use(requireAuth, requireAdmin);

  router.get("/overview", async (_req, res, next) => {
    try {
      const [categories, students, results, graphicQs, codingQs] =
        await Promise.all([
          store.listCategories(),
          store.listStudents(),
          store.listResults(),
          store.getQuestionsByCategory("graphic"),
          store.getQuestionsByCategory("coding"),
        ]);
      return res.json({
        categories,
        students,
        results,
        questionCounts: {
          graphic: graphicQs.length,
          coding: codingQs.length,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.get("/health", async (_req, res, next) => {
    try {
      const health = await store.getHealthStats();
      return res.json(health);
    } catch (err) {
      next(err);
    }
  });

  router.patch("/categories/:id", async (req, res, next) => {
    try {
      const patch = {};
      if (req.body?.name !== undefined) {
        const v = nonEmptyString(req.body.name);
        if (!v) return res.status(400).json({ error: "Invalid category name" });
        patch.name = v;
      }
      if (req.body?.shortName !== undefined) {
        const v = nonEmptyString(req.body.shortName);
        if (!v) return res.status(400).json({ error: "Invalid shortName" });
        patch.shortName = v;
      }
      if (req.body?.questionCount !== undefined) {
        const v = parsePositiveInt(req.body.questionCount, { min: 1, max: 500 });
        if (v === null) {
          return res
            .status(400)
            .json({ error: "questionCount must be an integer between 1 and 500" });
        }
        patch.questionCount = v;
      }
      if (req.body?.durationMinutes !== undefined) {
        const v = parsePositiveInt(req.body.durationMinutes, { min: 1, max: 360 });
        if (v === null) {
          return res
            .status(400)
            .json({ error: "durationMinutes must be an integer between 1 and 360" });
        }
        patch.durationMinutes = v;
      }

      const updated = await store.updateCategory(req.params.id, patch);
      if (!updated) {
        return res.status(404).json({ error: "Category not found" });
      }
      return res.json({ category: updated });
    } catch (err) {
      next(err);
    }
  });

  router.post("/students", async (req, res, next) => {
    try {
      const studentId = String(req.body?.studentId || "").trim();
      const password = String(req.body?.password || "exam@123");
      const name = String(req.body?.name || "").trim();
      const contactNumber = String(req.body?.contactNumber || "").trim();
      const dob = String(req.body?.dob || "").trim();
      const categoryId = String(req.body?.categoryId || "").trim();

      if (!studentId || !password || !name || !categoryId) {
        return res
          .status(400)
          .json({ error: "Student ID, password, name, and course are required" });
      }
      const cat = await store.getCategoryById(categoryId);
      if (!cat) {
        return res.status(400).json({ error: "Invalid categoryId" });
      }

      try {
        const student = await store.createStudent({
          studentId,
          password,
          name,
          contactNumber,
          dob,
          categoryId,
        });
        return res.status(201).json({ student });
      } catch (err) {
        if (err?.code === "23505") {
          return res.status(409).json({ error: "Student ID already exists" });
        }
        throw err;
      }
    } catch (err) {
      next(err);
    }
  });

  router.patch("/students/:id", async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) {
        return res.status(400).json({ error: "Invalid student id" });
      }
      const patch = {};
      if (req.body?.studentId !== undefined) {
        const v = nonEmptyString(req.body.studentId);
        if (!v) return res.status(400).json({ error: "Invalid studentId" });
        patch.studentId = v;
      }
      if (req.body?.name !== undefined) {
        const v = nonEmptyString(req.body.name);
        if (!v) return res.status(400).json({ error: "Invalid student name" });
        patch.name = v;
      }
      if (req.body?.password !== undefined && req.body.password !== "") {
        patch.password = String(req.body.password);
      }
      if (req.body?.contactNumber !== undefined) {
        patch.contactNumber = String(req.body.contactNumber).trim();
      }
      if (req.body?.dob !== undefined) {
        patch.dob = String(req.body.dob).trim();
      }
      if (req.body?.categoryId !== undefined) {
        const catId = nonEmptyString(req.body.categoryId);
        if (!catId || !(await store.getCategoryById(catId))) {
          return res.status(400).json({ error: "Invalid categoryId" });
        }
        patch.categoryId = catId;
      }
      if (req.body?.allowReattempt !== undefined) {
        patch.allowReattempt = Boolean(req.body.allowReattempt);
      }

      try {
        const updated = await store.updateStudent(id, patch);
        if (!updated) {
          return res.status(404).json({ error: "Student not found" });
        }
        return res.json({ student: updated });
      } catch (err) {
        if (err?.code === "23505") {
          return res.status(409).json({ error: "Student ID already exists" });
        }
        throw err;
      }
    } catch (err) {
      next(err);
    }
  });

  router.delete("/students/:id", async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) {
        return res.status(400).json({ error: "Invalid student id" });
      }
      const ok = await store.deleteStudent(id);
      if (!ok) {
        return res.status(404).json({ error: "Student not found" });
      }
      return res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  router.get("/questions", async (req, res, next) => {
    try {
      const categoryId = String(req.query?.categoryId || "graphic");
      const questions = await store.getQuestionsByCategory(categoryId);
      return res.json({ questions });
    } catch (err) {
      next(err);
    }
  });

  router.post("/questions", async (req, res, next) => {
    try {
      const categoryId = nonEmptyString(req.body?.categoryId);
      const questionEn = nonEmptyString(req.body?.questionEn);
      const questionHi = nonEmptyString(req.body?.questionHi);
      const optA = nonEmptyString(req.body?.options?.A);
      const optB = nonEmptyString(req.body?.options?.B);
      const optC = nonEmptyString(req.body?.options?.C);
      const optD = nonEmptyString(req.body?.options?.D);
      const correctOption = req.body?.correctOption;

      if (
        !categoryId ||
        !questionEn ||
        !questionHi ||
        !optA ||
        !optB ||
        !optC ||
        !optD ||
        !VALID_OPTIONS.has(correctOption)
      ) {
        return res.status(400).json({ error: "Incomplete question payload" });
      }
      if (!(await store.getCategoryById(categoryId))) {
        return res.status(400).json({ error: "Invalid categoryId" });
      }

      const created = await store.createQuestion({
        categoryId,
        questionEn,
        questionHi,
        options: { A: optA, B: optB, C: optC, D: optD },
        correctOption,
      });
      return res.status(201).json({ question: created });
    } catch (err) {
      next(err);
    }
  });

  router.patch("/questions/:id", async (req, res, next) => {
    try {
      const { categoryId, questionEn, questionHi, options, correctOption } =
        req.body || {};
      if (correctOption !== undefined && !VALID_OPTIONS.has(correctOption)) {
        return res.status(400).json({ error: "Invalid correctOption" });
      }
      if (categoryId !== undefined) {
        const cat = nonEmptyString(categoryId);
        if (!cat || !(await store.getCategoryById(cat))) {
          return res.status(400).json({ error: "Invalid categoryId" });
        }
      }
      const updated = await store.updateQuestion(req.params.id, {
        categoryId: categoryId !== undefined ? categoryId.trim() : undefined,
        questionEn: questionEn !== undefined ? nonEmptyString(questionEn) ?? undefined : undefined,
        questionHi: questionHi !== undefined ? nonEmptyString(questionHi) ?? undefined : undefined,
        options,
        correctOption,
      });
      if (!updated) {
        return res.status(404).json({ error: "Question not found" });
      }
      return res.json({ question: updated });
    } catch (err) {
      next(err);
    }
  });

  router.delete("/questions/:id", async (req, res, next) => {
    try {
      const ok = await store.deleteQuestion(req.params.id);
      if (!ok) {
        return res.status(404).json({ error: "Question not found" });
      }
      return res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  router.get("/results", async (_req, res, next) => {
    try {
      const results = await store.listResults();
      return res.json({ results });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
