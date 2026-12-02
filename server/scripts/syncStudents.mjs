/**
 * One-time script: sync real students into Supabase.
 * - Inserts each student from seedData.json if their studentId doesn't exist yet.
 * - Removes old test accounts (NIIT-G01, NIIT-C01) if they exist.
 * - Safe to run multiple times (idempotent).
 *
 * Usage: node server/scripts/syncStudents.mjs
 */

import "dotenv/config";
import pg from "pg";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SEED_PATH = path.resolve(__dirname, "../seedData.json");

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto
    .scryptSync(String(password), salt, 64)
    .toString("hex");
  return `${salt}:${derived}`;
}

const { Pool } = pg;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes("localhost")
    ? false
    : { rejectUnauthorized: false },
});

const seed = JSON.parse(fs.readFileSync(SEED_PATH, "utf8"));
const TEST_IDS = ["NIIT-G01", "NIIT-C01"];

let inserted = 0;
let skipped = 0;
let deleted = 0;

// Remove old test accounts
for (const testId of TEST_IDS) {
  const res = await pool.query(
    `DELETE FROM users WHERE student_id = $1 AND role = 'student' RETURNING student_id`,
    [testId]
  );
  if (res.rowCount > 0) {
    console.log(`  🗑  Removed test account: ${testId}`);
    deleted++;
  }
}

// Insert real students
for (const s of seed.students) {
  if (s.isTrial) continue;

  const existing = await pool.query(
    `SELECT id FROM users WHERE LOWER(student_id) = LOWER($1)`,
    [s.studentId]
  );

  if (existing.rows.length > 0) {
    console.log(`  ⏭  Skipped (already exists): ${s.studentId} — ${s.name}`);
    skipped++;
    continue;
  }

  await pool.query(
    `INSERT INTO users (student_id, password_hash, role, name, contact_number, dob, category_id)
     VALUES ($1, $2, 'student', $3, $4, '', $5)`,
    [
      s.studentId,
      hashPassword(s.password),
      s.name,
      s.contactNumber || "",
      s.categoryId,
    ]
  );
  console.log(`  ✅  Inserted: ${s.studentId} — ${s.name} (${s.categoryId})`);
  inserted++;
}

console.log(`\nDone. Inserted: ${inserted}, Skipped: ${skipped}, Deleted: ${deleted}`);
await pool.end();

