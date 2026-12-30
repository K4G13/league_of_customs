const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const { neon } = require('@neondatabase/serverless');

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error('Ustaw DATABASE_URL przed migracją.');
  }

  const sql = neon(process.env.DATABASE_URL);
  const sqlite = new DatabaseSync(process.env.DB || path.join(__dirname, '..', 'mecze.db'));

  await sql`
    CREATE TABLE IF NOT EXISTS m (
      id TEXT PRIMARY KEY,
      data TEXT,
      squad TEXT
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS cfg (
      k TEXT PRIMARY KEY,
      v TEXT
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      nick TEXT,
      puuid TEXT UNIQUE
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sess (
      token TEXT PRIMARY KEY,
      id TEXT,
      exp BIGINT
    )
  `;

  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS m(id TEXT PRIMARY KEY, data TEXT, squad TEXT);
    CREATE TABLE IF NOT EXISTS cfg(k TEXT PRIMARY KEY,v TEXT);
    CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,nick TEXT,puuid TEXT UNIQUE);
    CREATE TABLE IF NOT EXISTS sess(token TEXT PRIMARY KEY,id TEXT,exp INTEGER);
  `);

  for (const row of sqlite.prepare('SELECT * FROM m').all()) {
    await sql`
      INSERT INTO m(id,data,squad) VALUES(${row.id},${row.data},${row.squad})
      ON CONFLICT(id) DO UPDATE SET data=EXCLUDED.data,squad=EXCLUDED.squad
    `;
  }
  for (const row of sqlite.prepare('SELECT * FROM cfg').all()) {
    await sql`
      INSERT INTO cfg(k,v) VALUES(${row.k},${row.v})
      ON CONFLICT(k) DO UPDATE SET v=EXCLUDED.v
    `;
  }
  for (const row of sqlite.prepare('SELECT * FROM users').all()) {
    await sql`
      INSERT INTO users(id,nick,puuid) VALUES(${row.id},${row.nick},${row.puuid})
      ON CONFLICT(id) DO UPDATE SET nick=EXCLUDED.nick,puuid=EXCLUDED.puuid
    `;
  }
  for (const row of sqlite.prepare('SELECT * FROM sess').all()) {
    await sql`
      INSERT INTO sess(token,id,exp) VALUES(${row.token},${row.id},${row.exp})
      ON CONFLICT(token) DO UPDATE SET id=EXCLUDED.id,exp=EXCLUDED.exp
    `;
  }

  console.log('Migracja lokalnej bazy SQLite do Neon została zakończona.');
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
