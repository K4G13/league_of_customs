const { neon } = require('@neondatabase/serverless');
const sql = neon(process.env.DATABASE_URL);

module.exports = {
  async allMatches() {
    return sql`SELECT * FROM m`;
  },
  async oldMatch(id) {
    const rows = await sql`SELECT data FROM m WHERE id=${id}`;
    return rows[0] || null;
  },
  async saveMatch(id, data) {
    await sql`
      INSERT INTO m(id, data) VALUES(${id}, ${data})
      ON CONFLICT (id) DO UPDATE SET data=EXCLUDED.data
    `;
  },
  async updateSquad(id, squad) {
    await sql`UPDATE m SET squad=${squad} WHERE id=${id}`;
  },
  async deleteMatch(id) {
    await sql`DELETE FROM m WHERE id=${id}`;
  },
  async deleteAllMatches() {
    await sql`DELETE FROM m`;
  },
  async cfgAll() {
    return sql`SELECT k, v FROM cfg`;
  },
  async setCfg(k, v) {
    await sql`
      INSERT INTO cfg(k, v) VALUES(${k}, ${v})
      ON CONFLICT(k) DO UPDATE SET v=EXCLUDED.v
    `;
  },
  async upsertUser(id, nick) {
    await sql`
      INSERT INTO users(id,nick) VALUES(${id}, ${nick})
      ON CONFLICT(id) DO UPDATE SET nick=EXCLUDED.nick
    `;
  },
  async getPuuid(id) {
    const rows = await sql`SELECT puuid FROM users WHERE id=${id}`;
    return rows[0] || null;
  },
  async listUsers() {
    return sql`SELECT id,nick,puuid FROM users`;
  },
  async updatePuuid(id, puuid) {
    await sql`
      UPDATE users SET puuid=${puuid || null} WHERE id=${id}
    `;
  },
  async unlinkAll() {
    await sql`UPDATE users SET puuid=NULL`;
  },
  async sessionGet(token) {
    const rows = await sql`
      SELECT id FROM sess WHERE token=${token} AND exp>${Date.now()}
    `;
    return rows[0] || null;
  },
  async sessionInsert(token, id, exp) {
    await sql`INSERT INTO sess(token,id,exp) VALUES(${token},${id},${exp})`;
  },
  async sessionDelete(token) {
    await sql`DELETE FROM sess WHERE token=${token}`;
  },
};
