import { AsyncLocalStorage } from 'node:async_hooks';
import pg from 'pg';
import pgFormat from 'pg-format';

export interface IDbFormatReqObj {
  sql: string;
  values?: unknown[];
}

export interface IDbQueryReqObj {
  sql: string;
}

export interface IDbTransactionReqObj<T> {
  work: () => Promise<T>;
}

let pool: pg.Pool | null = null;
const transactionClient = new AsyncLocalStorage<pg.PoolClient>();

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
    const result = await (transactionClient.getStore() ?? getPool()).query(sql);
    return result.rows as T[];
  }

  /**
   * Every this.query() made inside work runs in one transaction, and any throw undoes them all.
   * Keep model calls outside: a transaction holds one of only a few connections.
   */
  protected async transaction<T>({ work }: IDbTransactionReqObj<T>): Promise<T> {
    const client = await getPool().connect();
    let broken: Error | undefined;
    try {
      await client.query('BEGIN');
      const result = await transactionClient.run(client, work);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK').catch((rollbackErr: Error) => {
        broken = rollbackErr;
      });
      throw err;
    } finally {
      client.release(broken);
    }
  }

  static async closeDb(): Promise<void> {
    if (pool) await pool.end();
    pool = null;
  }
}
