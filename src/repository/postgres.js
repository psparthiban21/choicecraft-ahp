import pg from "pg";

const { Pool } = pg;

export class PostgresEvaluationRepository {
  constructor(connectionString) {
    this.pool = new Pool({ connectionString });
  }

  async init() {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS evaluations (
        id UUID PRIMARY KEY,
        payload JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
  }

  async list() {
    const { rows } = await this.pool.query(
      "SELECT payload FROM evaluations ORDER BY updated_at DESC",
    );
    return rows.map((row) => row.payload);
  }

  async get(id) {
    const { rows } = await this.pool.query("SELECT payload FROM evaluations WHERE id = $1", [id]);
    return rows[0]?.payload ?? null;
  }

  async save(evaluation) {
    const saved = { ...evaluation, updatedAt: new Date().toISOString() };
    await this.pool.query(
      `INSERT INTO evaluations (id, payload, created_at, updated_at)
       VALUES ($1, $2::jsonb, $3, $4)
       ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = EXCLUDED.updated_at`,
      [saved.id, JSON.stringify(saved), saved.createdAt, saved.updatedAt],
    );
    return saved;
  }

  async close() {
    await this.pool.end();
  }
}
