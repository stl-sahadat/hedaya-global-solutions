import mysql, { type Pool, type ResultSetHeader } from 'mysql2/promise';

export interface ContactSubmissionInput {
  name: string;
  email: string;
  company?: string;
  service_interest?: string;
  message: string;
}

declare global {
  // eslint-disable-next-line no-var
  var __hgsMysqlPool: Pool | undefined;
}

function createPool(): Pool | null {
  const uri = process.env.MYSQL_URL;
  if (uri) {
    return mysql.createPool({
      uri,
      waitForConnections: true,
      connectionLimit: 10,
    });
  }

  const host = process.env.MYSQL_HOST;
  const user = process.env.MYSQL_USER;
  const database = process.env.MYSQL_DATABASE;
  if (!host || !user || !database) {
    return null;
  }

  return mysql.createPool({
    host,
    port: Number(process.env.MYSQL_PORT || 3306),
    user,
    password: process.env.MYSQL_PASSWORD || '',
    database,
    waitForConnections: true,
    connectionLimit: 10,
  });
}

export function getDbPool(): Pool | null {
  if (!globalThis.__hgsMysqlPool) {
    const pool = createPool();
    if (pool) globalThis.__hgsMysqlPool = pool;
  }
  return globalThis.__hgsMysqlPool ?? null;
}

export async function ensureTables(pool: Pool): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS contact_submissions (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(160) NOT NULL,
      email VARCHAR(190) NOT NULL,
      company VARCHAR(190) DEFAULT NULL,
      service_interest VARCHAR(160) DEFAULT NULL,
      message TEXT NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS newsletter_subscribers (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      email VARCHAR(190) NOT NULL UNIQUE,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);
}

export async function saveContactSubmission(
  input: ContactSubmissionInput
): Promise<{ storedInMysql: boolean; insertId?: number }> {
  const pool = getDbPool();
  if (!pool) return { storedInMysql: false };

  await ensureTables(pool);
  const [res] = await pool.execute<ResultSetHeader>(
    `INSERT INTO contact_submissions (name, email, company, service_interest, message)
     VALUES (?, ?, ?, ?, ?)`,
    [
      input.name,
      input.email,
      input.company ?? null,
      input.service_interest ?? null,
      input.message,
    ]
  );
  return { storedInMysql: true, insertId: res.insertId };
}

export async function saveNewsletterSubscriber(
  email: string
): Promise<{ storedInMysql: boolean }> {
  const pool = getDbPool();
  if (!pool) return { storedInMysql: false };

  await ensureTables(pool);
  await pool.execute(
    `INSERT IGNORE INTO newsletter_subscribers (email) VALUES (?)`,
    [email]
  );
  return { storedInMysql: true };
}
