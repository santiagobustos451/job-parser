export type RemotePolicy = 'remote_ok' | 'remote_only' | 'onsite_only';

export type TargetInput = {
  name: string;
  description: string;
  searchTerms: string[];
  preferredKeywords: string[];
  excludedTitleKeywords: string[];
  queries: string[];
  /** Spanish search queries, used by boards in Spanish (see JobSource.queryLanguages). */
  queriesEs: string[];
  remotePolicy: RemotePolicy;
  remoteRegions: string[];
  onsiteCities: string[];
  allowUnspecifiedRemote: boolean;
  enabled: boolean;
};

export type Target = TargetInput & {
  id: string;
  createdAt: string;
  updatedAt: string;
};
