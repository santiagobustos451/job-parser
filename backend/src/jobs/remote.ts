import { normalizeText } from '../domain/text.ts';

const HYBRID =
  /\bhibrid[oa]\b|\bhybrid\b|\bpresencial y remoto\b|\b[1-4] dias? presencial(es)?\b/;
const REMOTE_TITLE =
  /\b(remot[oae]|home ?office|teletrabajo|work from home|wfh)\b/;
const REMOTE_BODY =
  /\b(100 ?% remot[oae]|fully remote|full remote|remote position|remote role|trabajo remoto|modalidad:? remot[oa]|modalidad de trabajo:? remot[oa]|puesto remoto|posicion remota|esquema remoto|remote[- ]first|work from anywhere|trabajo desde casa)\b/;

/**
 * Work mode read from a posting's text, for boards that do not flag it.
 * True = remote, false = hybrid, null = the text does not say.
 * The title counts on any remote word; the description only on explicit phrases.
 */
export function remoteFromText(
  title: string,
  description: string,
): boolean | null {
  const head = normalizeText(title);
  if (HYBRID.test(head)) return false;
  if (REMOTE_TITLE.test(head)) return true;
  const body = normalizeText(description);
  if (REMOTE_BODY.test(body)) return true;
  if (HYBRID.test(body)) return false;
  return null;
}
