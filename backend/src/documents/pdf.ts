// The ONLY file importing unpdf: the text of a PDF, page after page.
import { extractText } from 'unpdf';

export async function pdfText(bytes: Uint8Array): Promise<string> {
  const { text } = await extractText(bytes, { mergePages: true });
  return text.replace(/[ \t]+\n/g, '\n').trim();
}
