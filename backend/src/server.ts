import { createApiServer, listen } from './api/server.ts';
import { applyNetwork } from './api/network.ts';
import { getArg } from './cli/lib/helpers.ts';
import { DB_PATH } from './db/client.ts';
import { runMigrations } from './db/migrate.ts';
import { backfillApplyInfo, backfillDuplicates } from './db/repos/jobs.ts';
import { loadHomeCountry } from './db/repos/settings.ts';
import { htmlToPdf } from './browser/session.ts';
import { startBot } from './runs/telegram-bot.ts';
import { failStaleSearches } from './db/repos/searches.ts';

const DEFAULT_PORT = 3001;
const DEFAULT_ORIGINS = ['http://localhost:5173', 'http://127.0.0.1:5173'];

async function main() {
  const port = Number(getArg('--port') ?? DEFAULT_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Invalid --port');
  }
  const extraOrigin = getArg('--origin');
  const allowedOrigins = extraOrigin
    ? [...DEFAULT_ORIGINS, extraOrigin]
    : DEFAULT_ORIGINS;

  await runMigrations(DB_PATH);
  loadHomeCountry();
  failStaleSearches();
  backfillDuplicates();
  backfillApplyInfo();

  const server = createApiServer({ port, allowedOrigins });
  await listen(server, port);
  startBot({ toPdf: htmlToPdf });
  console.log(
    `API listening on http://127.0.0.1:${port} (allowed origins: ${allowedOrigins.join(', ')})`,
  );
  // Other devices on the network: only when switched on in Settings. A failure leaves the app working here.
  await applyNetwork().catch((error) =>
    console.error(`The app could not open to your network: ${error.message}`),
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
