export const categories = ['Resume', 'Cover letter', 'Photograph', 'Signature', 'Marksheet', 'Certificate', 'Portfolio', 'Recommendation letter', 'Other'] as const;
export type Category = typeof categories[number];
export const profileFields = ['Full name', 'Email', 'Phone', 'Address', 'Education', 'Work experience', 'Skills', 'Projects', 'Achievements', 'Certifications', 'Social links', 'Portfolio links'] as const;
export type ProfileField = typeof profileFields[number];
export const components = {
  Address: ['Address line 1', 'Address line 2', 'City', 'State', 'Postal code', 'Country'],
  Education: ['Graduation date'],
} as const;
type Component = typeof components[keyof typeof components][number];
export interface ProfileEntry { id: string; text: string; details?: Partial<Record<Component, string>> }
export type Profile = Partial<Record<ProfileField, string | ProfileEntry[]>>;
export const repeatable = new Set<ProfileField>(['Address', 'Education', 'Work experience', 'Skills', 'Projects',
  'Achievements', 'Certifications', 'Social links', 'Portfolio links']);
export interface DocumentInfo {
  id: string; filename: string; mime: string; size: number; modified: number;
  category: Category; tags: string; description: string; version: number;
  created: string; updated: string;
}
export interface Catalog {
  profile: Profile;
  documents: DocumentInfo[];
  defaults: Partial<Record<Category, string>>;
}
export const maxBytes = 5 * 1024 * 1024;
export function compatible(file: Pick<DocumentInfo, 'filename' | 'size' | 'mime'>, accept: string, limit: number | null) {
  if (!file.size || file.size > Math.min(limit ?? maxBytes, maxBytes)) return false;
  const rules = accept.toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
  return !rules.length || rules.some(rule => rule.startsWith('.') ? file.filename.toLowerCase().endsWith(rule)
    : rule.endsWith('/*') ? file.mime.toLowerCase().startsWith(rule.slice(0, -1)) : file.mime.toLowerCase() === rule);
}
export function recommendedCategory(label: string): Category | undefined {
  const normalized = label.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (/\b(resume|cv)\b/.test(normalized)) return 'Resume';
  if (/\b(photo|photograph|headshot)\b/.test(normalized)) return 'Photograph';
  return categories.find(category => normalized.includes(category.toLowerCase()));
}
