import bcrypt from "bcryptjs";
import { pool } from "./config/db";

async function resetAdmin() {
  try {
    const email = process.env.ADMIN_EMAIL
      ?.trim()
      .toLowerCase();

    const password = process.env.ADMIN_PASSWORD;

    if (
      !email ||
      !password ||
      password.length < 12 ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      throw new Error("Invalid admin configuration");
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const result = await pool.query(
      `UPDATE users
       SET password_hash = $1
       WHERE email = $2
         AND role = 'admin'
       RETURNING id, email, role`,
      [passwordHash, email]
    );

    if (!result.rowCount) {
      throw new Error("Admin account not found");
    }

    console.log("Admin password updated successfully!");

  } catch (error) {
    console.error("Admin reset failed:", error);
    process.exitCode = 1;

  } finally {
    await pool.end();
  }
}

void resetAdmin();