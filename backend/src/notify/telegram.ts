// Telegram Bot API over fetch. The token never leaves this module and the settings table.

/** Telegram's limit for one message. */
const MAX_MESSAGE = 4096;

export type TelegramTarget = { token: string; chatId: string };

/** A button that opens a page or sends `data` back to the app. */
export type Button = { text: string } & ({ url: string } | { data: string });
export type Keyboard = Button[][];
export type TelegramMessage = {
  text: string;
  keyboard?: Keyboard;
  /** Arrives without a sound. */
  silent?: boolean;
};

export const isWebUrl = (url: string): boolean => /^https?:\/\//i.test(url);

export function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

/** Our keyboard in Telegram's format. */
const toMarkup = (keyboard: Keyboard) => ({
  inline_keyboard: keyboard.map((row) =>
    row.map((b) =>
      'url' in b
        ? { text: b.text, url: b.url }
        : { text: b.text, callback_data: b.data },
    ),
  ),
});

async function callApi(
  token: string,
  method: string,
  body: unknown,
  fetchImpl: typeof fetch,
  signal: AbortSignal = AbortSignal.timeout(20000),
): Promise<unknown> {
  let res: Response;
  try {
    res = await fetchImpl(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST',
      ...(body instanceof FormData
        ? { body }
        : {
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          }),
      signal,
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
  messages: (string | TelegramMessage)[],
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  for (const message of messages) {
    const { text, keyboard, silent }: TelegramMessage =
      typeof message === 'string' ? { text: message } : message;
    await callApi(
      target.token,
      'sendMessage',
      {
        chat_id: target.chatId,
        text: text.slice(0, MAX_MESSAGE),
        parse_mode: 'HTML',
        link_preview_options: { is_disabled: true },
        ...(silent ? { disable_notification: true } : {}),
        ...(keyboard ? { reply_markup: toMarkup(keyboard) } : {}),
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

export async function sendFile(
  target: TelegramTarget,
  name: string,
  content: Uint8Array,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  const form = new FormData();
  form.set('chat_id', target.chatId);
  form.set(
    'document',
    new Blob([new Uint8Array(content)], { type: 'application/pdf' }),
    name,
  );
  await callApi(target.token, 'sendDocument', form, fetchImpl);
}

export async function editButtons(
  target: TelegramTarget,
  messageId: number,
  keyboard: Keyboard,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  try {
    await callApi(
      target.token,
      'editMessageReplyMarkup',
      {
        chat_id: target.chatId,
        message_id: messageId,
        reply_markup: toMarkup(keyboard),
      },
      fetchImpl,
    );
  } catch (error) {
    // A second tap on the same button changes nothing; that is fine.
    if (!/not modified/.test(error instanceof Error ? error.message : '')) {
      throw error;
    }
  }
}

/** Sends one silent message and pins it. Returns its id, to edit or delete it later. */
export async function sendPinned(
  target: TelegramTarget,
  text: string,
  fetchImpl: typeof fetch = fetch,
): Promise<number | null> {
  const sent = (await callApi(
    target.token,
    'sendMessage',
    {
      chat_id: target.chatId,
      text: text.slice(0, MAX_MESSAGE),
      parse_mode: 'HTML',
      disable_notification: true,
    },
    fetchImpl,
  )) as { message_id?: number };
  const messageId = sent.message_id ?? null;
  if (messageId !== null) {
    // Pinning only keeps it in view; the message is there either way.
    await callApi(
      target.token,
      'pinChatMessage',
      {
        chat_id: target.chatId,
        message_id: messageId,
        disable_notification: true,
      },
      fetchImpl,
    ).catch(() => undefined);
  }
  return messageId;
}

export async function editText(
  target: TelegramTarget,
  messageId: number,
  text: string,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  await callApi(
    target.token,
    'editMessageText',
    {
      chat_id: target.chatId,
      message_id: messageId,
      text: text.slice(0, MAX_MESSAGE),
      parse_mode: 'HTML',
    },
    fetchImpl,
  );
}

export async function deleteMessage(
  target: TelegramTarget,
  messageId: number,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  await callApi(
    target.token,
    'deleteMessage',
    { chat_id: target.chatId, message_id: messageId },
    fetchImpl,
  );
}

/** Closes the button's spinner and shows a short notice. */
export async function answerButton(
  token: string,
  pressId: string,
  notice: string,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  await callApi(
    token,
    'answerCallbackQuery',
    { callback_query_id: pressId, text: notice.slice(0, 200) },
    fetchImpl,
  );
}

export type ButtonPress = {
  id: string;
  fromId: string;
  chatId: string;
  messageId: number;
  data: string;
};

export type Update = {
  id: number;
  /** The chat of a text message; its text is not read. */
  chat?: { chatId: string; name: string };
  press?: ButtonPress;
};

type RawUpdate = {
  update_id: number;
  message?: { chat?: { id: number; first_name?: string; title?: string } };
  callback_query?: {
    id: string;
    from: { id: number };
    data?: string;
    message?: {
      message_id: number;
      chat: { id: number };
    };
  };
};

function toUpdate(raw: RawUpdate): Update {
  const update: Update = { id: raw.update_id };
  const chat = raw.message?.chat;
  if (chat) {
    update.chat = {
      chatId: String(chat.id),
      name: chat.first_name ?? chat.title ?? '',
    };
  }
  const query = raw.callback_query;
  if (query?.data && query.message) {
    update.press = {
      id: query.id,
      fromId: String(query.from.id),
      chatId: String(query.message.chat.id),
      messageId: query.message.message_id,
      data: query.data,
    };
  }
  return update;
}

const POLL_SECONDS = 50;

/** Waits up to POLL_SECONDS for news of the bot. `offset` confirms the earlier ones. */
export async function getUpdates(
  token: string,
  offset: number,
  signal: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<Update[]> {
  const timeout = AbortSignal.timeout((POLL_SECONDS + 15) * 1000);
  const raw = (await callApi(
    token,
    'getUpdates',
    {
      offset,
      timeout: POLL_SECONDS,
      allowed_updates: ['message', 'callback_query'],
    },
    fetchImpl,
    AbortSignal.any([signal, timeout]),
  )) as RawUpdate[];
  return raw.map(toUpdate);
}
