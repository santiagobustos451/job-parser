import { createHash } from 'node:crypto';
import { getDb } from '../client.ts';
import type { MasterProfile } from '../../types/master-profile.ts';

export type StoredProfile = {
  masterCv: MasterProfile;
  hash: string;
  updatedAt: string;
};

export function getProfile(): StoredProfile | null {
  const row = getDb()
    .prepare('SELECT master_cv, hash, updated_at FROM profile WHERE id = 1')
    .get() as
    { master_cv: string; hash: string; updated_at: string } | undefined;

  return row
    ? {
        masterCv: JSON.parse(row.master_cv) as MasterProfile,
        hash: row.hash,
        updatedAt: row.updated_at,
      }
    : null;
}

export function saveProfile(masterCv: MasterProfile): StoredProfile {
  const json = JSON.stringify(masterCv);
  const hash = createHash('sha256').update(json).digest('hex').slice(0, 16);

  getDb()
    .prepare(
      `INSERT INTO profile (id, master_cv, hash) VALUES (1, ?, ?)
       ON CONFLICT(id) DO UPDATE SET master_cv = excluded.master_cv,
         hash = excluded.hash, updated_at = datetime('now')`,
    )
    .run(json, hash);

  return getProfile() as StoredProfile;
}
