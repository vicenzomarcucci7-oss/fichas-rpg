// Aplica as migrações do Prisma direto pelos arquivos SQL, na ordem, cada uma numa transação.
// Registra na mesma tabela que o Prisma usa (_prisma_migrations), então continua compatível com
// "prisma migrate deploy". Nunca apaga tabelas nem dados.
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { FriendlyError } = require("./database");

const DDL = `CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
  "id" VARCHAR(36) PRIMARY KEY NOT NULL,
  "checksum" VARCHAR(64) NOT NULL,
  "finished_at" TIMESTAMPTZ,
  "migration_name" VARCHAR(255) NOT NULL,
  "logs" TEXT,
  "rolled_back_at" TIMESTAMPTZ,
  "started_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "applied_steps_count" INTEGER NOT NULL DEFAULT 0
)`;

function listMigrations(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((d) => fs.existsSync(path.join(dir, d, "migration.sql")))
    .sort();
}

async function migrate(client, dir, log) {
  await client.query(DDL);
  const done = await client.query(`SELECT migration_name, checksum, finished_at, rolled_back_at FROM "_prisma_migrations"`);
  const applied = [];
  for (const name of listMigrations(dir)) {
    const sql = fs.readFileSync(path.join(dir, name, "migration.sql"), "utf8");
    const checksum = crypto.createHash("sha256").update(sql).digest("hex");
    const rows = done.rows.filter((r) => r.migration_name === name && !r.rolled_back_at);
    if (rows.some((r) => r.finished_at)) {
      if (!rows.some((r) => r.checksum === checksum)) log.warn(`Migração ${name} já aplicada com conteúdo diferente (mantida como está).`);
      continue;
    }
    if (rows.length) {
      throw new FriendlyError("Uma atualização anterior do banco de dados ficou incompleta. Seus dados não foram apagados.", `Migração pendente: ${name}`);
    }
    log.info(`Aplicando migração ${name}`);
    try {
      await client.query("BEGIN");
      await client.query(sql);
      await client.query(
        `INSERT INTO "_prisma_migrations" (id, checksum, finished_at, migration_name, applied_steps_count) VALUES ($1, $2, now(), $3, 1)`,
        [crypto.randomUUID(), checksum, name],
      );
      await client.query("COMMIT");
      applied.push(name);
    } catch (e) {
      await client.query("ROLLBACK").catch(() => {});
      throw new FriendlyError("Não foi possível atualizar o banco de dados. Seus dados foram preservados.", `${name}: ${e.message}`);
    }
  }
  const all = await client.query(`SELECT migration_name FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL ORDER BY migration_name`);
  return { applied, all: all.rows.map((r) => r.migration_name) };
}

module.exports = { migrate, listMigrations };
