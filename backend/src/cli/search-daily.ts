// The daily run: search every enabled target, then send the digest of new jobs.
//   node src/cli/search-daily.ts [--no-search] [--dry-run]
// --no-search  only build and send the digest
// --dry-run    print the digest instead of sending it; jobs stay unreported
import { runMigrations } from '../db/migrate.ts';
import { DB_PATH, close } from '../db/client.ts';
import { getSearchRun } from '../db/repos/searches.ts';
import type { SearchRun } from '../db/repos/searches.ts';
import { sendDigest } from '../runs/digest-run.ts';
import { loadHomeCountry } from '../db/repos/settings.ts';
import { executeSearch, prepareSearch } from '../runs/search-run.ts';

async function main() {
  await runMigrations(DB_PATH);
  loadHomeCountry();

  let run: SearchRun | null = null;
  if (!process.argv.includes('--no-search')) {
    // Throws when a search is already running (for example one started in the app).
    const prepared = prepareSearch({ scrape: true });
    await executeSearch(prepared);
    run = getSearchRun(prepared.id);
  }

  const digest = await sendDigest({
    run,
    dryRun: process.argv.includes('--dry-run'),
  });
  if (digest.sent) {
    console.log(
      `Digest sent: ${digest.included} jobs, ${digest.leftOut} left out.`,
    );
  } else {
    console.log(digest.messages.join('\n\n'));
    if (!process.argv.includes('--dry-run')) {
      console.error(
        'Telegram is not set up (Settings, Daily digest), so nothing was sent.',
      );
    }
  }
  close();
  if (run?.state === 'failed') {
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
