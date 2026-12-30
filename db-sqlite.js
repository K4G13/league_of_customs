const { DatabaseSync } = require('node:sqlite');

module.exports = file => {
  const db = new DatabaseSync(file);
  db.exec(`
    CREATE TABLE IF NOT EXISTS m(id TEXT PRIMARY KEY, data TEXT, squad TEXT);
    CREATE TABLE IF NOT EXISTS cfg(k TEXT PRIMARY KEY,v TEXT);
    CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,nick TEXT,puuid TEXT UNIQUE);
    CREATE TABLE IF NOT EXISTS sess(token TEXT PRIMARY KEY,id TEXT,exp INTEGER);
  `);

  return {
    async allMatches() {
      return db.prepare('SELECT * FROM m').all();
    },
    async oldMatch(id) {
      return db.prepare('SELECT data FROM m WHERE id=?').get(id);
    },
    async saveMatch(id, data) {
      db.prepare('INSERT INTO m(id,data) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data').run(id, data);
    },
    async updateSquad(id, squad) {
      db.prepare('UPDATE m SET squad=? WHERE id=?').run(squad, id);
    },
    async deleteMatch(id) {
      db.prepare('DELETE FROM m WHERE id=?').run(id);
    },
    async deleteAllMatches() {
      db.exec('DELETE FROM m');
    },
    async cfgAll() {
      return db.prepare('SELECT * FROM cfg').all();
    },
    async setCfg(k, v) {
      db.prepare('INSERT INTO cfg VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').run(k, v);
    },
    async upsertUser(id, nick) {
      db.prepare('INSERT INTO users(id,nick) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET nick=excluded.nick').run(id, nick);
    },
    async getPuuid(id) {
      return db.prepare('SELECT puuid FROM users WHERE id=?').get(id);
    },
    async listUsers() {
      return db.prepare('SELECT id,nick,puuid FROM users').all();
    },
    async updatePuuid(id, puuid) {
      db.prepare('UPDATE users SET puuid=? WHERE id=?').run(puuid, id);
    },
    async unlinkAll() {
      db.exec('UPDATE users SET puuid=NULL');
    },
    async sessionGet(token) {
      return db.prepare('SELECT id FROM sess WHERE token=? AND exp>?').get(token, Date.now());
    },
    async sessionInsert(token, id, exp) {
      db.prepare('INSERT INTO sess VALUES(?,?,?)').run(token, id, exp);
    },
    async sessionDelete(token) {
      db.prepare('DELETE FROM sess WHERE token=?').run(token);
    },
  };
};
