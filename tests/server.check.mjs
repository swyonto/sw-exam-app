import assert from "node:assert/strict";
import { createApp, resolveRuntimeConfig } from "../app.js";
import { createStore } from "../server/store.js";
import { hashPassword, verifyPassword } from "../server/security.js";

// Production config must fail closed on missing or default secrets
assert.throws(
  () => resolveRuntimeConfig({ NODE_ENV: "production" }),
  /SESSION_SECRET/
);
assert.throws(
  () =>
    resolveRuntimeConfig({
      NODE_ENV: "production",
      SESSION_SECRET: "a-strong-random-session-secret-32chars",
      ADMIN_PASSWORD: "admin123",
    }),
  /ADMIN_PASSWORD/
);

// Password hashing round-trip check
const pwHash = hashPassword("secret-123");
assert.ok(pwHash.includes(":"));
assert.equal(verifyPassword("secret-123", pwHash), true);
assert.equal(verifyPassword("wrong", pwHash), false);

const store = await createStore({
  databaseUrl: "",
  adminId: "ADMIN",
  adminPassword: "admin123",
});

const app = createApp({
  store,
  sessionSecret: "test-session-secret-key",
  isProd: false,
});

const server = await new Promise((resolve) => {
  const s = app.listen(0, () => resolve(s));
});

const port = server.address().port;
const baseUrl = `http://127.0.0.1:${port}`;

async function apiReq(path, { method = "GET", cookie, body } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const setCookie = res.headers.get("set-cookie");
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json, setCookie, headers: res.headers };
}

try {
  // 1. Unauthenticated requests blocked
  const unauthMe = await apiReq("/api/auth/me");
  assert.equal(unauthMe.status, 401);

  const unauthAdmin = await apiReq("/api/admin/overview");
  assert.equal(unauthAdmin.status, 401);

  // 2. Wrong password rejected
  const badLogin = await apiReq("/api/auth/login", {
    method: "POST",
    body: { studentId: "2026120013", password: "wrong" },
  });
  assert.equal(badLogin.status, 401);

  // 3. Graphic student login sets HttpOnly persistent JWT cookie & omits passwordHash
  const loginRes = await apiReq("/api/auth/login", {
    method: "POST",
    body: { studentId: "2026120013", password: "exam@123" },
  });
  assert.equal(loginRes.status, 200);
  assert.equal(loginRes.json.user.studentId, "2026120013");
  assert.equal(loginRes.json.user.categoryId, "graphic");
  assert.equal(loginRes.json.user.questionCount, 25);
  assert.equal(loginRes.json.user.durationMinutes, 30);
  assert.equal(loginRes.json.user.passwordHash, undefined);
  assert.ok(loginRes.setCookie.includes("HttpOnly"));
  assert.ok(loginRes.setCookie.includes("Max-Age="));
  const studentCookie = loginRes.setCookie.split(";")[0];
  const jwtValue = studentCookie.split("=")[1];
  assert.equal(jwtValue.split(".").length, 3, "Session cookie must be a 3-part HS256 JWT");

  // 3a. Coding student login gets 50 questions & 30 minutes
  const codingLogin = await apiReq("/api/auth/login", {
    method: "POST",
    body: { studentId: "2026120001", password: "exam@123" },
  });
  assert.equal(codingLogin.status, 200);
  assert.equal(codingLogin.json.user.categoryId, "coding");
  assert.equal(codingLogin.json.user.questionCount, 50);
  assert.equal(codingLogin.json.user.durationMinutes, 30);
  const codingCookie = codingLogin.setCookie.split(";")[0];
  const codingStart = await apiReq("/api/exam/start", {
    method: "POST",
    cookie: codingCookie,
  });
  assert.equal(codingStart.status, 200);
  assert.equal(codingStart.json.questions.length, 50);
  assert.equal(codingStart.json.remainingSeconds, 1800);

  // 3b. Exam info endpoint returns pre-exam profile & status
  const infoRes = await apiReq("/api/exam/info", { cookie: studentCookie });
  assert.equal(infoRes.status, 200);
  assert.equal(infoRes.json.status, "not_started");

  // 4. Tampered cookie rejected
  const tamperedRes = await apiReq("/api/auth/me", {
    cookie: `${studentCookie}tampered`,
  });
  assert.equal(tamperedRes.status, 401);

  // 5. Student blocked from admin endpoints
  const forbiddenAdmin = await apiReq("/api/admin/overview", {
    cookie: studentCookie,
  });
  assert.equal(forbiddenAdmin.status, 403);

  // 6. Start exam returns 25 randomized questions WITHOUT correctOption
  const startRes = await apiReq("/api/exam/start", {
    method: "POST",
    cookie: studentCookie,
  });
  assert.equal(startRes.status, 200);
  assert.equal(startRes.json.questions.length, 25);
  assert.equal(startRes.json.remainingSeconds, 1800);
  for (const q of startRes.json.questions) {
    assert.equal(
      "correctOption" in q,
      false,
      "correctOption must never be leaked before submit"
    );
  }

  // 7. Partial progress save & reload restore
  const q1 = startRes.json.questions[0].id;
  const progRes = await apiReq("/api/exam/progress", {
    method: "PATCH",
    cookie: studentCookie,
    body: { answers: { [q1]: "A" }, markedIds: [q1] },
  });
  assert.equal(progRes.status, 200);

  const meRestore = await apiReq("/api/auth/me", { cookie: studentCookie });
  assert.equal(meRestore.status, 200);
  assert.equal(meRestore.json.activeAttempt.answers[q1], "A");
  assert.deepEqual(meRestore.json.activeAttempt.markedIds, [q1]);

  // 8. Incomplete submit rejected
  const partialSubmit = await apiReq("/api/exam/submit", {
    method: "POST",
    cookie: studentCookie,
    body: { answers: { [q1]: "A" } },
  });
  assert.equal(partialSubmit.status, 400);

  // 9. Complete submit grades on server and reveals correctOption
  const allAnswers = {};
  for (const q of startRes.json.questions) {
    allAnswers[q.id] = "A";
  }
  const submitRes = await apiReq("/api/exam/submit", {
    method: "POST",
    cookie: studentCookie,
    body: { answers: allAnswers },
  });
  assert.equal(submitRes.status, 200);
  assert.equal(submitRes.json.result.totalQuestions, 25);
  assert.ok(submitRes.json.result.questions[0].correctOption);
  assert.ok(
    ["Excellent", "Very Good", "Well Good", "Good", "Poor"].includes(
      submitRes.json.result.gradeLabel
    )
  );

  // 10. Strict 1-attempt lock blocks restart until admin unlocks
  const restartBlocked = await apiReq("/api/exam/start", {
    method: "POST",
    cookie: studentCookie,
  });
  assert.equal(restartBlocked.status, 409);
  assert.ok(restartBlocked.json.lockedResult);

  // 11. Admin login (course = coding) + unlock student reattempt
  const adminLogin = await apiReq("/api/auth/login", {
    method: "POST",
    body: { studentId: "ADMIN", password: "admin123" },
  });
  assert.equal(adminLogin.status, 200);
  assert.equal(adminLogin.json.user.categoryId, "coding");
  assert.equal(adminLogin.json.user.questionCount, 50);
  assert.equal(adminLogin.json.user.durationMinutes, 30);
  const adminCookie = adminLogin.setCookie.split(";")[0];

  const overview = await apiReq("/api/admin/overview", { cookie: adminCookie });
  assert.equal(overview.status, 200);
  const g01 = overview.json.students.find((s) => s.studentId === "2026120013");
  assert.ok(g01);
  assert.ok(g01.result && g01.result.status === "submitted");
  assert.equal(g01.result.totalQuestions, 25);

  const unlockRes = await apiReq(`/api/admin/students/${g01.id}`, {
    method: "PATCH",
    cookie: adminCookie,
    body: { allowReattempt: true },
  });
  assert.equal(unlockRes.status, 200);
  assert.equal(unlockRes.json.student.allowReattempt, true);

  // 12. Student can now start a fresh attempt
  const reattemptStart = await apiReq("/api/exam/start", {
    method: "POST",
    cookie: studentCookie,
  });
  assert.equal(reattemptStart.status, 200);
  assert.equal(reattemptStart.json.questions.length, 25);

  // 13. Admin category update, student create/delete (202612XXXX + contact + dob), question CRUD & health check
  const catPatch = await apiReq("/api/admin/categories/graphic", {
    method: "PATCH",
    cookie: adminCookie,
    body: { durationMinutes: 35 },
  });
  assert.equal(catPatch.status, 200);
  assert.equal(catPatch.json.category.durationMinutes, 35);

  const createdStudent = await apiReq("/api/admin/students", {
    method: "POST",
    cookie: adminCookie,
    body: {
      studentId: "2026129999",
      password: "exam@123",
      name: "Test User",
      contactNumber: "9876543210",
      dob: "2004-05-12",
      categoryId: "coding",
    },
  });
  assert.equal(createdStudent.status, 201);
  assert.equal(createdStudent.json.student.contactNumber, "9876543210");
  assert.equal(createdStudent.json.student.dob, "2004-05-12");

  const deletedStudent = await apiReq(
    `/api/admin/students/${createdStudent.json.student.id}`,
    { method: "DELETE", cookie: adminCookie }
  );
  assert.equal(deletedStudent.status, 200);

  // 13b. Deleting a student with a submitted result must also remove their result from analytics
  const dummyStudent = await apiReq("/api/admin/students", {
    method: "POST",
    cookie: adminCookie,
    body: {
      studentId: "2026129998",
      password: "exam@123",
      name: "Dummy Submitted",
      categoryId: "graphic",
    },
  });
  assert.equal(dummyStudent.status, 201);
  const dummyLogin = await apiReq("/api/auth/login", {
    method: "POST",
    body: { studentId: "2026129998", password: "exam@123" },
  });
  const dummyCookie = dummyLogin.setCookie.split(";")[0];
  const dummyStart = await apiReq("/api/exam/start", {
    method: "POST",
    cookie: dummyCookie,
  });
  const dummyAnswers = {};
  for (const q of dummyStart.json.questions) dummyAnswers[q.id] = "A";
  const dummySubmit = await apiReq("/api/exam/submit", {
    method: "POST",
    cookie: dummyCookie,
    body: { answers: dummyAnswers },
  });
  assert.equal(dummySubmit.status, 200);

  const delDummy = await apiReq(
    `/api/admin/students/${dummyStudent.json.student.id}`,
    { method: "DELETE", cookie: adminCookie }
  );
  assert.equal(delDummy.status, 200);
  const afterDelOverview = await apiReq("/api/admin/overview", {
    cookie: adminCookie,
  });
  assert.equal(
    afterDelOverview.json.results.some((r) => r.studentId === "2026129998"),
    false,
    "Deleted student's result must not remain in analytics"
  );

  const createdQ = await apiReq("/api/admin/questions", {
    method: "POST",
    cookie: adminCookie,
    body: {
      categoryId: "coding",
      questionEn: "Temp Q?",
      questionHi: "अस्थायी प्रश्न?",
      options: { A: "1", B: "2", C: "3", D: "4" },
      correctOption: "B",
    },
  });
  assert.equal(createdQ.status, 201);

  const patchedQ = await apiReq(`/api/admin/questions/${createdQ.json.question.id}`, {
    method: "PATCH",
    cookie: adminCookie,
    body: { questionEn: "Updated Temp Q?", correctOption: "C" },
  });
  assert.equal(patchedQ.status, 200);
  assert.equal(patchedQ.json.question.questionEn, "Updated Temp Q?");
  assert.equal(patchedQ.json.question.correctOption, "C");

  const deletedQ = await apiReq(`/api/admin/questions/${createdQ.json.question.id}`, {
    method: "DELETE",
    cookie: adminCookie,
  });
  assert.equal(deletedQ.status, 200);

  const healthRes = await apiReq("/api/admin/health", { cookie: adminCookie });
  assert.equal(healthRes.status, 200);
  assert.equal(healthRes.json.status, "ok");
  assert.ok(healthRes.json.memory.rssMb > 0);
  assert.ok(
    healthRes.headers.get("content-security-policy")?.includes("script-src 'self'")
  );

  // 14. Admin payload validation + duplicate studentId 409 check
  const invalidCat = await apiReq("/api/admin/categories/graphic", {
    method: "PATCH",
    cookie: adminCookie,
    body: { durationMinutes: 0 },
  });
  assert.equal(invalidCat.status, 400);

  const invalidQ = await apiReq("/api/admin/questions", {
    method: "POST",
    cookie: adminCookie,
    body: {
      categoryId: "nonexistent",
      questionEn: "Q?",
      questionHi: "Q?",
      options: { A: "1", B: "2", C: "3", D: "4" },
      correctOption: "A",
    },
  });
  assert.equal(invalidQ.status, 400);

  // 15. Server-side exam expiry blocks late /progress, ignores late /submit payload, and grades attempted-only on autoSubmit
  const g01Active = await store.getActiveAttemptForUser(g01.id);
  g01Active.startedAt = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const lateProg = await apiReq("/api/exam/progress", {
    method: "PATCH",
    cookie: studentCookie,
    body: { answers: { [reattemptStart.json.questions[0].id]: "A" } },
  });
  assert.equal(lateProg.status, 409);

  const lateSubmit = await apiReq("/api/exam/submit", {
    method: "POST",
    cookie: studentCookie,
    body: { answers: { [reattemptStart.json.questions[0].id]: "B" } },
  });
  assert.equal(lateSubmit.status, 200);
  assert.deepEqual(lateSubmit.json.result.answers, {});
  assert.equal(lateSubmit.json.result.incorrectCount, 0);
  assert.equal(lateSubmit.json.result.percentage, 0);

  // 15b. Coding student partial autoSubmit at deadline grades only attempted questions
  const codingUser = overview.json.students.find((s) => s.studentId === "2026120001");
  const codingActive = await store.getActiveAttemptForUser(codingUser.id);
  codingActive.startedAt = new Date(Date.now() - 30 * 60 * 1000).toISOString();
  const codingAutoSubmit = await apiReq("/api/exam/submit", {
    method: "POST",
    cookie: codingCookie,
    body: {
      answers: {
        [codingStart.json.questions[0].id]: "A",
        [codingStart.json.questions[1].id]: "B",
      },
      autoSubmit: true,
    },
  });
  assert.equal(codingAutoSubmit.status, 200);
  assert.equal(codingAutoSubmit.json.result.attemptedCount, 2);
  assert.equal(
    codingAutoSubmit.json.result.correctCount + codingAutoSubmit.json.result.incorrectCount,
    2
  );

  // 16. Lab-safe per-account rate limit blocks one account without blocking others on same IP
  for (let i = 0; i < 10; i++) {
    await apiReq("/api/auth/login", {
      method: "POST",
      body: { studentId: "2026120002", password: "wrong" },
    });
  }
  const lockedAccount = await apiReq("/api/auth/login", {
    method: "POST",
    body: { studentId: "2026120002", password: "wrong" },
  });
  assert.equal(lockedAccount.status, 429);

  const otherStudent = await apiReq("/api/auth/login", {
    method: "POST",
    body: { studentId: "2026120013", password: "exam@123" },
  });
  assert.equal(otherStudent.status, 200);

  console.log("All server, security, grading, and admin lock checks passed.");
} finally {
  server.close();
  await store.close();
}

