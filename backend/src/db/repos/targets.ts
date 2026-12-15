import { getDb } from '../client.ts';
import type { Target, TargetInput, RemotePolicy } from '../../types/target.ts';

type TargetRow = {
  id: string;
  name: string;
  description: string;
  search_terms: string;
  preferred_keywords: string;
  excluded_title_keywords: string;
  queries: string;
  queries_es: string;
  remote_policy: RemotePolicy;
  remote_regions: string;
  onsite_cities: string;
  allow_unspecified_remote: number;
  enabled: number;
  created_at: string;
  updated_at: string;
};

function toTarget(row: TargetRow): Target {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    searchTerms: JSON.parse(row.search_terms) as string[],
    preferredKeywords: JSON.parse(row.preferred_keywords) as string[],
    excludedTitleKeywords: JSON.parse(row.excluded_title_keywords) as string[],
    queries: JSON.parse(row.queries) as string[],
    queriesEs: JSON.parse(row.queries_es) as string[],
    remotePolicy: row.remote_policy,
    remoteRegions: JSON.parse(row.remote_regions) as string[],
    onsiteCities: JSON.parse(row.onsite_cities) as string[],
    allowUnspecifiedRemote: row.allow_unspecified_remote === 1,
    enabled: row.enabled === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listTargets(): Target[] {
  const rows = getDb()
    .prepare('SELECT * FROM targets ORDER BY created_at, id')
    .all() as TargetRow[];
  return rows.map(toTarget);
}

export function getTarget(id: string): Target | null {
  const row = getDb().prepare('SELECT * FROM targets WHERE id = ?').get(id) as
    TargetRow | undefined;
  return row ? toTarget(row) : null;
}

function params(input: TargetInput) {
  return [
    input.name,
    input.description,
    JSON.stringify(input.searchTerms),
    JSON.stringify(input.preferredKeywords),
    JSON.stringify(input.excludedTitleKeywords),
    JSON.stringify(input.queries),
    JSON.stringify(input.queriesEs),
    input.remotePolicy,
    JSON.stringify(input.remoteRegions),
    JSON.stringify(input.onsiteCities),
    input.allowUnspecifiedRemote ? 1 : 0,
    input.enabled ? 1 : 0,
  ];
}

export function createTarget(id: string, input: TargetInput): Target {
  getDb()
    .prepare(
      `INSERT INTO targets (
         name, description, search_terms, preferred_keywords,
         excluded_title_keywords, queries, queries_es, remote_policy,
         remote_regions, onsite_cities, allow_unspecified_remote, enabled, id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(...params(input), id);
  return getTarget(id) as Target;
}

export function updateTarget(id: string, input: TargetInput): Target | null {
  const result = getDb()
    .prepare(
      `UPDATE targets SET
         name = ?, description = ?, search_terms = ?, preferred_keywords = ?,
         excluded_title_keywords = ?, queries = ?, queries_es = ?,
         remote_policy = ?, remote_regions = ?, onsite_cities = ?, allow_unspecified_remote = ?,
         enabled = ?, updated_at = datetime('now')
       WHERE id = ?`,
    )
    .run(...params(input), id);
  return result.changes > 0 ? getTarget(id) : null;
}

/** Deletes the target and its job links. Jobs themselves are kept. */
export function deleteTarget(id: string): boolean {
  const db = getDb();
  db.prepare('DELETE FROM job_targets WHERE target_id = ?').run(id);
  return db.prepare('DELETE FROM targets WHERE id = ?').run(id).changes > 0;
}
