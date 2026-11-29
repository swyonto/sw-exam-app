import express from "express";
import { VALID_OPTIONS } from "../utils/examFormatters.js";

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
      const updated = await store.updateCategory(req.params.id, {
        name: req.body?.name,
        shortName: req.body?.shortName,
        questionCount: req.body?.questionCount,
        durationMinutes: req.body?.durationMinutes,
      });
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
      const updated = await store.updateStudent(id, {
        studentId: req.body?.studentId,
        password: req.body?.password,
        name: req.body?.name,
        contactNumber: req.body?.contactNumber,
        dob: req.body?.dob,
        categoryId: req.body?.categoryId,
        allowReattempt: req.body?.allowReattempt,
      });
      if (!updated) {
        return res.status(404).json({ error: "Student not found" });
      }
      return res.json({ student: updated });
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
      const { categoryId, questionEn, questionHi, options, correctOption } =
        req.body || {};
      if (
        !categoryId ||
        !questionEn ||
        !questionHi ||
        !options?.A ||
        !options?.B ||
        !options?.C ||
        !options?.D ||
        !VALID_OPTIONS.has(correctOption)
      ) {
        return res.status(400).json({ error: "Incomplete question payload" });
      }
      const created = await store.createQuestion({
        categoryId,
        questionEn,
        questionHi,
        options,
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
      const updated = await store.updateQuestion(req.params.id, {
        categoryId,
        questionEn,
        questionHi,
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
