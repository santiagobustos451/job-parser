// Telegram Bot API over fetch. The token never leaves this module and the settings table.

/** Telegram's limit for one message. */
const MAX_MESSAGE = 4096;

export type TelegramTarget = { token: string; chatId: string };

export function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

/** Joins blocks into as few messages as fit Telegram's size limit. A block is never split. */
export function packMessages(blocks: string[], max = MAX_MESSAGE): string[] {
  const messages: string[] = [];
  let current = '';
  for (const block of blocks) {
    const piece = block.length > max ? block.slice(0, max) : block;
    if (current !== '' && current.length + 2 + piece.length > max) {
      messages.push(current);
      current = '';
    }
    current = current === '' ? piece : `${current}\n\n${piece}`;
  }
  if (current !== '') messages.push(current);
  return messages;
}

async function callApi(
  token: string,
  method: string,
  body: unknown,
  fetchImpl: typeof fetch,
): Promise<unknown> {
  let res: Response;
  try {
    res = await fetchImpl(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    });
  } catch (error) {
    // The URL holds the token, so the original message is not passed on.
    throw new Error(
      `Telegram could not be reached (${error instanceof Error ? error.name : 'error'})`,
    );
  }
  const data = (await res.json().catch(() => null)) as {
    ok?: boolean;
    description?: string;
    result?: unknown;
  } | null;
  if (!res.ok || !data?.ok) {
    throw new Error(
      `Telegram refused the request: ${data?.description ?? `HTTP ${res.status}`}`,
    );
  }
  return data.result;
}

/** Sends HTML-formatted messages in order. Link previews are off. */
export async function sendTelegram(
  target: TelegramTarget,
  messages: string[],
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  for (const text of messages) {
    await callApi(
      target.token,
      'sendMessage',
      {
        chat_id: target.chatId,
        text,
        parse_mode: 'HTML',
        link_preview_options: { is_disabled: true },
      },
      fetchImpl,
    );
  }
}

/**
 * The chat that last wrote to the bot, or null when nobody has. Used to find
 * the chat id after the user sends the bot any message.
 */
export async function findTelegramChat(
  token: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ chatId: string; name: string } | null> {
  const updates = (await callApi(
    token,
    'getUpdates',
    { allowed_updates: ['message'] },
    fetchImpl,
  )) as {
    message?: {
      chat?: { id: number; first_name?: string; title?: string };
    };
  }[];
  const chat = updates.findLast((u) => u.message?.chat)?.message?.chat;
  return chat
    ? { chatId: String(chat.id), name: chat.first_name ?? chat.title ?? '' }
    : null;
}
