import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pool } from "./config/db";

async function migrateAIUsage() {
  try {
    const sql = readFileSync(
      resolve(
        process.cwd(),
        "database/003_ai_usage.sql"
      ),
      "utf8"
    );

    await pool.query(sql);

    console.log(
      "AI usage tracking table created successfully!"
    );

  } catch (error) {
    console.error("Migration failed:", error);
    process.exitCode = 1;

  } finally {
    await pool.end();
  }
}

void migrateAIUsage();