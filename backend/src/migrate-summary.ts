import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pool } from "./config/db";

async function migrateSummary() {
  try {
    const sql = readFileSync(
      resolve(
        process.cwd(),
        "database/002_innings_summaries.sql"
      ),
      "utf8"
    );

    await pool.query(sql);

    console.log(
      "Innings summaries table created successfully!"
    );

  } catch (error) {
    console.error("Migration failed:", error);
    process.exitCode = 1;

  } finally {
    await pool.end();
  }
}

void migrateSummary();