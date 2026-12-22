import { pool } from "./config/db";

async function seed() {
  await pool.query(
    `INSERT INTO matches (
      id, team_one, team_two,
      current_innings, runs, wickets,
      legal_balls, last_seq, status
    )
    VALUES ($1, $2, $3, 1, 0, 0, 0, 0, 'live')
    ON CONFLICT (id) DO NOTHING`,
    [
      "demo",
      "Bengaluru Strikers",
      "Mumbai Thunder"
    ]
  );

  console.log("Demo match initialized successfully!");

  const result = await pool.query(
    "SELECT * FROM matches WHERE id = $1",
    ["demo"]
  );

  console.log(result.rows[0]);
}

seed()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());