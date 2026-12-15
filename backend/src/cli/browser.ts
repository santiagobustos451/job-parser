// Opens the shared browser window, e.g. to look at a site or log in by hand.
//   node src/cli/browser.ts [url]
import { DB_PATH, close } from '../db/client.ts';
import { runMigrations } from '../db/migrate.ts';
import { browserSession } from '../browser/session.ts';

async function main() {
  await runMigrations(DB_PATH);
  await browserSession.open(process.argv[2]);
  console.log('Browser window open. Close it to exit.');
  await browserSession.whenClosed();
  close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
