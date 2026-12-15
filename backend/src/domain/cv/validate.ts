import type { MasterProfile } from '../../types/master-profile.ts';

export type ValidationIssue = { path: string; message: string };

export type ValidationResult<T> =
  { ok: true; value: T } | { ok: false; errors: ValidationIssue[] };

type Obj = Record<string, unknown>;

const EXPERIENCE_TYPES = [
  'employment',
  'freelance',
  'project',
  'teaching',
  'internship',
  'other',
];
const EDUCATION_STATUSES = ['completed', 'paused', 'in_progress'];

class Checker {
  errors: ValidationIssue[] = [];

  fail(path: string, message: string): void {
    this.errors.push({ path, message });
  }

  object(path: string, value: unknown): Obj | null {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return value as Obj;
    }
    this.fail(path, 'must be an object');
    return null;
  }

  string(path: string, value: unknown, optional = false): string {
    if (typeof value === 'string' && value.trim() !== '') {
      return value;
    }
    if (!(optional && value === undefined)) {
      this.fail(path, 'must be a non-empty string');
    }
    return '';
  }

  nullableString(path: string, value: unknown): string | null {
    if (value === null) {
      return null;
    }
    return this.string(path, value);
  }

  oneOf<T extends string>(path: string, value: unknown, allowed: string[]): T {
    if (typeof value === 'string' && allowed.includes(value)) {
      return value as T;
    }
    this.fail(path, `must be one of: ${allowed.join(', ')}`);
    return allowed[0] as T;
  }

  array<T>(
    path: string,
    value: unknown,
    item: (v: unknown, p: string) => T,
  ): T[] {
    if (!Array.isArray(value)) {
      this.fail(path, 'must be an array');
      return [];
    }
    return value.map((v, i) => item(v, `${path}[${i}]`));
  }
}

export function validateMasterProfile(
  input: unknown,
): ValidationResult<MasterProfile> {
  const c = new Checker();
  const root = c.object('$', input);
  if (!root) {
    return { ok: false, errors: c.errors };
  }

  const identityObj = c.object('identity', root.identity) ?? {};
  const linkedin = c.string('identity.linkedin', identityObj.linkedin, true);
  const identity: MasterProfile['identity'] = {
    name: c.string('identity.name', identityObj.name),
    location: c.string('identity.location', identityObj.location),
    headline: c.string('identity.headline', identityObj.headline),
    email: c.string('identity.email', identityObj.email),
    phone: c.string('identity.phone', identityObj.phone),
    ...(linkedin ? { linkedin } : {}),
  };

  const experience = c.array('experience', root.experience, (v, p) => {
    const o = c.object(p, v) ?? {};
    return {
      type: c.oneOf<MasterProfile['experience'][number]['type']>(
        `${p}.type`,
        o.type,
        EXPERIENCE_TYPES,
      ),
      organization: c.string(`${p}.organization`, o.organization),
      role: c.string(`${p}.role`, o.role),
      startDate: c.string(`${p}.startDate`, o.startDate),
      endDate: c.nullableString(`${p}.endDate`, o.endDate),
      description: c.array(`${p}.description`, o.description, (d, dp) =>
        c.string(dp, d),
      ),
    };
  });

  const education = c.array('education', root.education, (v, p) => {
    const o = c.object(p, v) ?? {};
    return {
      institution: c.string(`${p}.institution`, o.institution),
      title: c.string(`${p}.title`, o.title),
      status: c.oneOf<MasterProfile['education'][number]['status']>(
        `${p}.status`,
        o.status,
        EDUCATION_STATUSES,
      ),
      startDate: c.string(`${p}.startDate`, o.startDate),
      endDate: c.nullableString(`${p}.endDate`, o.endDate),
    };
  });

  const skills = c.array('skills', root.skills, (v, p) => {
    const o = c.object(p, v) ?? {};
    return {
      category: c.string(`${p}.category`, o.category),
      items: c.array(`${p}.items`, o.items, (s, sp) => c.string(sp, s)),
    };
  });

  const languages = c.array('languages', root.languages, (v, p) => {
    const o = c.object(p, v) ?? {};
    return {
      language: c.string(`${p}.language`, o.language),
      level: c.string(`${p}.level`, o.level),
    };
  });

  if (c.errors.length > 0) {
    return { ok: false, errors: c.errors };
  }
  return {
    ok: true,
    value: { identity, experience, education, skills, languages },
  };
}
