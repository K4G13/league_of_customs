const path = require('path');

async function createDb() {
  if (process.env.DATABASE_URL) {
    return require('./db-neon');
  }

  const sqlite = require('./db-sqlite');
  return sqlite(process.env.DB || path.join(__dirname, 'mecze.db'));
}

module.exports = createDb;
