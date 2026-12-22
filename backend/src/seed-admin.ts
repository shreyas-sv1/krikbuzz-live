import bcrypt from "bcryptjs";
import { pool } from "./config/db";

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password || password.length < 12) {
    throw new Error("Valid admin credentials are required");
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const result = await pool.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (email) DO NOTHING
     RETURNING id, name, email, role`,
    ["Admin", email.toLowerCase(), passwordHash, "admin"]
  );

  if (result.rowCount) {
    console.log("Admin account created successfully!");
    console.log(result.rows[0]);
  } else {
    console.log("Account already exists; no changes made.");
  }
}

seedAdmin()
  .catch((error) => {
    console.error("Admin seed failed:", error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());