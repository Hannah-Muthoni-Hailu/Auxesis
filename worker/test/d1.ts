import { DatabaseSync } from 'node:sqlite'

// A stand-in for Cloudflare D1 that runs on Node's built-in SQLite, so the API and the real
// migration files can be tested without Cloudflare. It supports the calls the Worker makes.

type Row = Record<string, unknown>

class Statement {
  private db: DatabaseSync
  readonly sql: string
  private params: unknown[]

  constructor(db: DatabaseSync, sql: string, params: unknown[] = []) {
    this.db = db
    this.sql = sql
    this.params = params
  }

  bind(...params: unknown[]) {
    return new Statement(this.db, this.sql, params)
  }

  // Runs now and returns what D1 would. Shared by run/all/first and by batch(), which needs it synchronous.
  exec() {
    for (const p of this.params) {
      if (p === undefined || typeof p === 'boolean') throw new Error(`Bad value for D1: ${String(p)} in: ${this.sql}`)
    }
    const stmt = this.db.prepare(this.sql)
    if (stmt.columns().length > 0) {
      const results = stmt.all(...(this.params as never[])).map((r) => ({ ...r }) as Row)
      return { success: true, results, meta: { changes: 0 } }
    }
    const info = stmt.run(...(this.params as never[]))
    return { success: true, results: [] as Row[], meta: { changes: Number(info.changes) } }
  }

  async run() {
    return this.exec()
  }
  async all<T = Row>() {
    return this.exec() as unknown as { results: T[]; success: boolean; meta: { changes: number } }
  }
  async first<T = Row>(column?: string): Promise<T | null> {
    const row = this.exec().results[0]
    if (!row) return null
    return (column ? row[column] : row) as T
  }
}

export class TestD1 {
  readonly sqlite = new DatabaseSync(':memory:')

  prepare(sql: string) {
    return new Statement(this.sqlite, sql)
  }

  /** Runs several statements as one all-or-nothing change, like D1's batch(). */
  async batch(statements: Statement[]) {
    this.sqlite.exec('BEGIN')
    try {
      const out = statements.map((s) => s.exec())
      this.sqlite.exec('COMMIT')
      return out
    } catch (error) {
      this.sqlite.exec('ROLLBACK')
      throw error
    }
  }

  exec(sql: string) {
    this.sqlite.exec(sql)
  }
}
