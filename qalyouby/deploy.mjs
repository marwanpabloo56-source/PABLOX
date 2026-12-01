import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const config = '.qalyouby-deploy.toml';
const name = 'pablox-qalyouby';
const run = (args, capture = false) => execFileSync('npx', ['--yes', 'wrangler@4', ...args], {
  encoding: 'utf8', stdio: capture ? ['ignore', 'pipe', 'inherit'] : 'inherit'
});

const databases = JSON.parse(run(['d1', 'list', '--json'], true));
const db = databases.find(database => database.name === name);
if (!db || !/^[0-9a-f-]{36}$/i.test(db.uuid)) {
  throw new Error('Cannot find pablox-qalyouby in the selected Cloudflare account.');
}
const base = readFileSync('wrangler.toml', 'utf8');
try {
  writeFileSync(config, base + '\n[[d1_databases]]\nbinding = "DB"\ndatabase_name = "' + name + '"\ndatabase_id = "' + db.uuid + '"\n');
  run(['d1', 'execute', 'DB', '--remote', '--file=schema.sql', '--yes', '--config', config]);
  run(['deploy', '--config', config]);
} finally {
  rmSync(config, {force:true});
}
