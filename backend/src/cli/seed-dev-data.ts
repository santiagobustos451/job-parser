// Dev seed targets: the author's four role families (see practical-plan.md, P2).
// "queries" / "queriesEs" are the broad words sent to the boards; "searchTerms"
// are the title fragments that decide which found jobs belong to the target.
const remoteRegions = ['Argentina', 'LATAM', 'Latin America', 'South America'];

const commonExcluded = [
  'intern',
  'internship',
  'pasante',
  'pasantía',
  'recruiter',
  'recruitment',
  'accountant',
  'contable',
  'vendedor',
  'ventas',
  'sales representative',
  'sales executive',
];

type SeedTarget = {
  id?: string;
  name: string;
  description?: string;
  searchTerms: string[];
  preferredKeywords: string[];
  excludedTitleKeywords: string[];
  queries: string[];
  queriesEs: string[];
  remotePolicy: 'remote_ok';
  remoteRegions: string[];
  onsiteCities: string[];
};

const common = {
  remotePolicy: 'remote_ok' as const,
  remoteRegions,
  onsiteCities: ['Córdoba'],
};

export const seedTargets: SeedTarget[] = [
  {
    name: 'AI Operations',
    description:
      'AI operations, implementation and workflow roles: designing AI-assisted processes with human validation, without ML research.',
    queries: ['AI', 'automation', 'operations analyst'],
    queriesEs: ['inteligencia artificial', 'automatización', 'IA'],
    searchTerms: [
      'AI',
      'IA',
      'artificial intelligence',
      'inteligencia artificial',
      'automation',
      'automatización',
      'LLM',
      'prompt',
      'GenAI',
      'operations analyst',
      'analista de operaciones',
      'analista de procesos',
      'process analyst',
    ],
    preferredKeywords: [
      'AI',
      'LLM',
      'prompt',
      'automation',
      'workflow',
      'human-in-the-loop',
      'data quality',
      'Python',
      'SQL',
      'process',
      'operations',
      'implementation',
    ],
    excludedTitleKeywords: [
      ...commonExcluded,
      'marketing',
      'machine learning researcher',
      'research scientist',
    ],
    ...common,
  },
  {
    name: 'Technical PM / Business Analyst',
    description:
      'Technical project management, delivery and business analysis for software and data projects.',
    queries: [
      'project manager',
      'business analyst',
      'analyst',
      'delivery manager',
    ],
    queriesEs: [
      'analista funcional',
      'líder de proyecto',
      'analista',
      'project manager',
    ],
    searchTerms: [
      'project manager',
      'program manager',
      'project lead',
      'project coordinator',
      'delivery manager',
      'delivery lead',
      'business analyst',
      'systems analyst',
      'technical analyst',
      'product owner',
      'scrum master',
      'PMO',
      'analista funcional',
      'analista de negocios',
      'analista de sistemas',
      'analista técnico',
      'líder de proyecto',
      'líder de proyectos',
      'líder técnico',
      'jefe de proyecto',
      'jefe de proyectos',
      'gerente de proyectos',
      'coordinador de proyectos',
    ],
    preferredKeywords: [
      'software',
      'requirements',
      'stakeholders',
      'Agile',
      'Scrum',
      'Jira',
      'SQL',
      'Python',
      'AI',
      'reporting',
      'data',
      'delivery',
    ],
    excludedTitleKeywords: [
      ...commonExcluded,
      'marketing',
      'obra',
      'civil',
      'construction',
      'construcción',
    ],
    ...common,
  },
  {
    name: 'Full Stack Web Developer',
    description:
      'Full-stack and web development roles (PHP/Symfony, JavaScript/TypeScript, React).',
    queries: ['developer', 'full stack', 'software engineer', 'PHP'],
    queriesEs: ['desarrollador', 'programador', 'full stack'],
    searchTerms: [
      'full stack',
      'fullstack',
      'full-stack',
      'web developer',
      'desarrollador web',
      'programador web',
      'frontend',
      'front end',
      'backend',
      'back end',
      'PHP',
      'Symfony',
      'React',
      'JavaScript',
      'TypeScript',
      'Node',
      'developer',
      'desarrollador',
      'desarrolladora',
      'programador',
      'software engineer',
      'ingeniero de software',
    ],
    preferredKeywords: [
      'React',
      'TypeScript',
      'JavaScript',
      'PHP',
      'Symfony',
      'Node.js',
      'REST API',
      'SQL',
      'Docker',
    ],
    excludedTitleKeywords: [...commonExcluded, 'designer', 'diseñador'],
    ...common,
  },
  {
    name: 'Support / Software Asset Management',
    description:
      'Technical support and software asset management / licensing analyst roles.',
    queries: ['support', 'software asset management', 'licensing', 'help desk'],
    queriesEs: [
      'soporte',
      'soporte técnico',
      'mesa de ayuda',
      'licenciamiento',
    ],
    searchTerms: [
      'technical support',
      'support engineer',
      'support specialist',
      'support analyst',
      'application support',
      'customer support',
      'soporte técnico',
      'soporte',
      'mesa de ayuda',
      'help desk',
      'helpdesk',
      'service desk',
      'software asset',
      'asset management',
      'SAM',
      'ITAM',
      'licensing',
      'license',
      'licenciamiento',
      'licencias',
    ],
    preferredKeywords: [
      'software asset management',
      'licensing',
      'SAM',
      'ITAM',
      'ServiceNow',
      'Flexera',
      'troubleshooting',
      'tickets',
      'SaaS',
      'SQL',
      'software',
    ],
    excludedTitleKeywords: commonExcluded,
    ...common,
  },
];
