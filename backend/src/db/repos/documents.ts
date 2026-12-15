import { getDb } from '../client.ts';

export type DocumentKind = 'prompt' | 'resume' | 'cover_letter';

export type StoredDocument = {
  id: number;
  jobId: number;
  kind: DocumentKind;
  content: string;
  model: string | null;
  createdAt: string;
};

type DocumentRow = {
  id: number;
  job_id: number;
  kind: DocumentKind;
  content: string;
  model: string | null;
  created_at: string;
};

function toDocument(row: DocumentRow): StoredDocument {
  return {
    id: row.id,
    jobId: row.job_id,
    kind: row.kind,
    content: row.content,
    model: row.model,
    createdAt: row.created_at,
  };
}

export function insertDocument(
  jobId: number,
  kind: DocumentKind,
  content: string,
  model: string | null,
): StoredDocument {
  const row = getDb()
    .prepare(
      'INSERT INTO documents (job_id, kind, content, model) VALUES (?, ?, ?, ?) RETURNING *',
    )
    .get(jobId, kind, content, model) as DocumentRow;
  return toDocument(row);
}

export function listDocuments(jobId: number): StoredDocument[] {
  const rows = getDb()
    .prepare('SELECT * FROM documents WHERE job_id = ? ORDER BY id DESC')
    .all(jobId) as DocumentRow[];
  return rows.map(toDocument);
}
