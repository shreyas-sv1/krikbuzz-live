import { pool } from "./config/db";
import fs from "node:fs";
import path from "node:path";

async function migrate() {
  const client = await pool.connect();

  try {
    const schemaPath = path.join(
      process.cwd(),
      "database",
      "schema.sql"
    );

    const sql = fs.readFileSync(schemaPath, "utf8");

    await client.query("BEGIN");
    await client.query(sql);
    await client.query("COMMIT");

    console.log("All database tables created successfully!");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

migrate()
  .catch((error) => {
    console.error("Migration failed:", error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());