import { Pool } from "pg";
import dotenv from "dotenv";

dotenv.config();

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is missing");
}

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
  connectionTimeoutMillis: 30000,
  idleTimeoutMillis: 30000,
  keepAlive: true
});

// Handle connection errors on individual clients
pool.on("connect", (client) => {
  client.on("error", (error) => {
    console.error(
      "Database client error:",
      error.message
    );
  });
});

// Handle errors from idle pooled connections
pool.on("error", (error) => {
  console.error(
    "Database pool error:",
    error.message
  );
});