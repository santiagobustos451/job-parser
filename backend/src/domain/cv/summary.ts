import type { MasterProfile } from '../../types/master-profile.ts';

/**
 * Compact CV text for fit scoring. Leaves out name, email, and phone: the
 * scorer does not need them.
 */
export function cvSummary(cv: MasterProfile): string {
  const lines: string[] = [];
  lines.push(`Headline: ${cv.identity.headline}`);
  lines.push(`Location: ${cv.identity.location}`);
  lines.push('Skills:');
  for (const group of cv.skills) {
    lines.push(`- ${group.category}: ${group.items.join(', ')}`);
  }
  lines.push('Experience:');
  for (const exp of cv.experience) {
    const end = exp.endDate ?? 'present';
    lines.push(
      `- ${exp.role} at ${exp.organization} (${exp.startDate} - ${end})`,
    );
    for (const line of exp.description.slice(0, 2)) {
      lines.push(`  * ${line}`);
    }
  }
  lines.push('Education:');
  for (const edu of cv.education) {
    lines.push(`- ${edu.title}, ${edu.institution} (${edu.status})`);
  }
  lines.push(
    `Languages: ${cv.languages.map((l) => `${l.language} (${l.level})`).join(', ')}`,
  );
  return lines.join('\n');
}

export function cvSkills(cv: MasterProfile): string[] {
  return cv.skills.flatMap((group) => group.items);
}
