import type { Job } from './jobs/types.ts';
import type { MasterProfile } from './types/master-profile.ts';
import type { Target } from './types/target.ts';

export const fakeCv: MasterProfile = {
  identity: {
    name: 'Ana Example',
    location: 'Testville',
    headline: 'Frontend developer',
    email: 'ana@example.com',
    phone: '000',
  },
  experience: [
    {
      type: 'employment',
      organization: 'Acme',
      role: 'Frontend Developer',
      startDate: '2020-01',
      endDate: null,
      description: ['Built React apps in TypeScript'],
    },
  ],
  education: [
    {
      institution: 'Example U',
      title: 'BSc',
      status: 'completed',
      startDate: '2015',
      endDate: '2019',
    },
  ],
  skills: [{ category: 'Languages', items: ['TypeScript', 'React', 'SQL'] }],
  languages: [{ language: 'English', level: 'C1' }],
};

export function fakeTarget(overrides: Partial<Target> = {}): Target {
  return {
    id: 'frontend',
    name: 'Frontend Developer',
    description: '',
    searchTerms: ['Frontend Developer', 'React Developer'],
    preferredKeywords: ['React', 'TypeScript'],
    excludedTitleKeywords: ['intern', 'administración'],
    queries: ['frontend developer'],
    queriesEs: [],
    remotePolicy: 'remote_ok',
    remoteRegions: ['Argentina', 'LATAM'],
    onsiteCities: ['Córdoba'],
    allowUnspecifiedRemote: true,
    enabled: true,
    createdAt: '',
    updatedAt: '',
    ...overrides,
  };
}

export function fakeJob(overrides: Partial<Job> = {}): Job {
  return {
    source: 'indeed',
    sourceId: 'id-1',
    title: 'Frontend Developer',
    company: 'Globex',
    location: 'Remote',
    url: 'https://example.com/1',
    directUrl: null,
    datePosted: new Date().toISOString().slice(0, 10),
    description: 'We use React and TypeScript.',
    isRemote: true,
    salary: { min: null, max: null, currency: null, interval: null },
    ...overrides,
  };
}
