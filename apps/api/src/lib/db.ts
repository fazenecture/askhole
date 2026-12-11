import pg from 'pg';
import pgFormat from 'pg-format';

export interface IDbFormatReqObj {
  sql: string;
  values?: unknown[];
}

export interface IDbQueryReqObj {
  sql: string;
}

let pool: pg.Pool | null = null;

const getPool = (): pg.Pool => {
  if (!pool) {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
    pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
  }
  return pool;
};

/**
 * Base class for every DB layer. Use %L for values and %I for identifiers.
 * Each DB method runs exactly one query: this.format() then this.query().
 */
export class Db {
  protected format({ sql, values = [] }: IDbFormatReqObj): string {
    return pgFormat(sql, ...values);
  }

  protected async query<T>({ sql }: IDbQueryReqObj): Promise<T[]> {
    const result = await getPool().query(sql);
    return result.rows as T[];
  }

  static async closeDb(): Promise<void> {
    if (pool) await pool.end();
    pool = null;
  }
}
