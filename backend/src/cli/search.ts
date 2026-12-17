// Testing CLI. Same code path as POST /api/searches, run in the foreground.
//   node src/cli/search.ts [--target <id>] [--no-scrape]
import { runMigrations } from '../db/migrate.ts';
import { DB_PATH, close } from '../db/client.ts';
import { getSearchRun } from '../db/repos/searches.ts';
import { loadHomeCountry } from '../db/repos/settings.ts';
import { executeSearch, prepareSearch } from '../runs/search-run.ts';
import { getArg } from './lib/helpers.ts';

async function main() {
  await runMigrations(DB_PATH);
  loadHomeCountry();

  const targetId = getArg('--target');
  const prepared = prepareSearch({
    targetIds: targetId ? [targetId] : undefined,
    scrape: !process.argv.includes('--no-scrape'),
  });

  await executeSearch(prepared);

  const run = getSearchRun(prepared.id);
  console.log(JSON.stringify(run, null, 2));
  close();
  if (run?.state === 'failed') {
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
