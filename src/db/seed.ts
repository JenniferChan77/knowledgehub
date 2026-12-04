import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { hashPassword } from '../utils/password.js';
import { pool } from './pool.js';

// Seeding deletes everything first. Never let it touch production.
if (env.NODE_ENV === 'production') {
  logger.error('Refusing to seed a production database');
  process.exit(1);
}

const SEED_PASSWORD = 'password123';

async function seed(): Promise<void> {
  const passwordHash = await hashPassword(SEED_PASSWORD);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Empty all three tables and restart the ids at 1.
    await client.query('TRUNCATE comments, articles, users RESTART IDENTITY CASCADE');

    // Inserting several rows at once: VALUES (...), (...). $1 is used twice.
    const { rows: users } = await client.query<{ id: number }>(
      `INSERT INTO users (email, password_hash, name)
       VALUES ('alice@example.com', $1, 'Alice'),
              ('bob@example.com',   $1, 'Bob')
       RETURNING id`,
      [passwordHash],
    );
    const [alice, bob] = users;
    if (!alice || !bob) throw new Error('Seeding users failed');

    // 30 articles in ONE statement: even numbers by Alice, odd by Bob,
    // each one minute older than the previous.
    await client.query(
      `INSERT INTO articles (author_id, title, body, created_at)
       SELECT CASE WHEN n % 2 = 0 THEN $1::int ELSE $2::int END,
              'Article ' || n,
              'This is the body of article ' || n || '.',
              now() - make_interval(mins => n)
       FROM generate_series(1, 30) AS n`,
      [alice.id, bob.id],
    );

    await client.query('COMMIT');
    logger.info(`Seeded 2 users (password: ${SEED_PASSWORD}) and 30 articles`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

try {
  await seed();
} catch (error) {
  logger.error('Seeding failed', { error });
  process.exitCode = 1;
} finally {
  await pool.end();
}
