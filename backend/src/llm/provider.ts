/** One piece of a message that mixes text and pictures (the OpenAI format). */
export type ContentPart =
  | { type: 'text'; text: string }
  /** A picture as a data URL. */
  | { type: 'image_url'; image_url: { url: string } };

export type Message = {
  role: 'system' | 'user' | 'assistant';
  content: string | ContentPart[];
};

export type LLMResponse = {
  content: string | null;
  finishReason: string | null;
  usage?: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
  };
};

export interface LLMProvider {
  readonly model: string;
  /** "Provider / model", shown to the user and saved with ratings. */
  readonly label: string;
  complete(messages: Message[]): Promise<LLMResponse>;
}
