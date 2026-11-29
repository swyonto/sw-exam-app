import "dotenv/config";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const ROOT = path.resolve(import.meta.dirname, "../..");
const SEED_PATH = path.join(ROOT, "server/seedData.json");

const SOURCES = {
  coding: path.join(ROOT, "coding-questions.md"),
  graphic: path.join(ROOT, "graphic-questions.md"),
};

function parseQuestionMarkdown(categoryId, filePath) {
  const md = fs.readFileSync(filePath, "utf8");
  const blocks = md.split(/^### (?:HTML|CSS|Graphic) Q\d+\s*$/m).slice(1);
  assert.equal(
    blocks.length,
    50,
    `Expected 50 question blocks in ${path.basename(filePath)}, got ${blocks.length}`
  );

  return blocks.map((block, idx) => {
    const getField = (label) => {
      const m = block.match(new RegExp(`^- \\*\\*${label}:\\*\\*\\s*(.+)$`, "m"));
      assert.ok(m, `Missing ${label} in ${categoryId} block #${idx + 1}`);
      return m[1].trim();
    };

    const answerRaw = getField("Answer").replace(/`/g, "").trim();
    assert.ok(
      ["A", "B", "C", "D"].includes(answerRaw),
      `Invalid answer in ${categoryId} block #${idx + 1}: ${answerRaw}`
    );

    return {
      id: `${categoryId}-${idx + 1}`,
      categoryId,
      questionEn: getField("EN"),
      questionHi: getField("HI"),
      options: {
        A: getField("A"),
        B: getField("B"),
        C: getField("C"),
        D: getField("D"),
      },
      correctOption: answerRaw,
    };
  });
}

const requested = process.argv.slice(2);
const targets =
  requested.length > 0 ? requested : ["coding", "graphic"];

for (const cat of targets) {
  assert.ok(SOURCES[cat], `Unknown category: ${cat}. Use coding or graphic.`);
}

const seed = JSON.parse(fs.readFileSync(SEED_PATH, "utf8"));
const parsedByCat = {};
for (const cat of targets) {
  parsedByCat[cat] = parseQuestionMarkdown(cat, SOURCES[cat]);
  seed.questions[cat] = parsedByCat[cat];
}
fs.writeFileSync(SEED_PATH, JSON.stringify(seed, null, 2));
console.log("Updated server/seedData.json for:", targets.join(", "));

const dbUrl = (process.env.DATABASE_URL || "").trim();
assert.ok(dbUrl.length > 0, "DATABASE_URL must be set in .env");

const pool = new pg.Pool({
  connectionString: dbUrl,
  ssl: dbUrl.includes("localhost") ? false : { rejectUnauthorized: false },
});

const client = await pool.connect();
try {
  await client.query("BEGIN");
  for (const cat of targets) {
    const delRes = await client.query(
      "DELETE FROM questions WHERE category_id = $1",
      [cat]
    );
    console.log(`Deleted old ${cat} questions from Supabase:`, delRes.rowCount);

    for (const q of parsedByCat[cat]) {
      await client.query(
        `INSERT INTO questions (id, category_id, question_en, question_hi, option_a, option_b, option_c, option_d, correct_option)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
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

    await client.query(
      "UPDATE results SET status = 'archived' WHERE category_id = $1 AND status = 'in_progress'",
      [cat]
    );
  }
  await client.query("COMMIT");
} catch (err) {
  await client.query("ROLLBACK");
  throw err;
} finally {
  client.release();
}

for (const cat of ["coding", "graphic"]) {
  const cntRes = await pool.query(
    "SELECT COUNT(*)::int AS cnt FROM questions WHERE category_id = $1",
    [cat]
  );
  console.log(`Supabase ${cat} count:`, cntRes.rows[0].cnt);
  assert.equal(cntRes.rows[0].cnt, 50);
}

await pool.end();

