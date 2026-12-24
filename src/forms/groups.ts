import type { Contact } from './messages';

export interface Group {
  members: HTMLInputElement[];
  labels: string[];
  match: Pick<Contact, 'key' | 'reason'>;
  signature: string;
}

export function groupMatch(type: string, name: string, legend: string): Group['match'] | undefined {
  const key = legend.trim().toLowerCase();
  const field = name.toLowerCase().replace(/\[\]$/, '');
  if (type === 'checkbox' && field === 'skills' && ['skills','technical skills'].includes(key))
    return { key: 'Skills', reason: 'Skill checkbox' };
  if (type === 'radio' && field === key) {
    for (const part of ['City','State','Country'] as const)
      if (part.toLowerCase() === key) return { key: part, reason: 'Radio group' };
  }
}

const unsafe = /consent|agree|accept|terms|privacy|legal|market|subscribe|newsletter|promot|opt.in|authoriz|payment|password|otp|verification|billing|card|signature|certify|declar|waiver|permission|policy/i;
export function inspectGroup(first: HTMLInputElement, text: (el: Element | null) => string,
  visible: (input: HTMLInputElement) => boolean, requireEmpty: boolean): Group | undefined {
  const fieldset = first.closest('fieldset');
  if (!fieldset || fieldset.parentElement?.closest('fieldset') || fieldset.querySelector('input') !== first) return;
  const legend = text(fieldset.querySelector(':scope > legend'));
  const match = groupMatch(first.type, first.name, legend);
  if (!match || fieldset.matches('[aria-label],[aria-labelledby],[aria-describedby],[role]')) return;
  const context = text(fieldset);
  if (context.length > 240 || unsafe.test([fieldset.id, fieldset.name, fieldset.title, first.form?.id, first.form?.name, context].join(' '))) return;
  const members = Array.from(fieldset.querySelectorAll('input'));
  if (members.length < 2 || members.length > 50 || fieldset.querySelector('select,textarea,button,fieldset')) return;
  // Radios with the same owner and name can uncheck each other across fieldsets.
  const peers = Array.from(document.getElementsByName(first.name)).filter(el =>
    el instanceof HTMLInputElement && el.type === first.type && el.form === first.form);
  if (peers.length !== members.length || peers.some((el,i) => el !== members[i])) return;
  const labels: string[] = [];
  const values: string[] = [];
  for (const input of members) {
    const label = input.labels?.[0];
    if (!visible(input) || input.indeterminate || !label || input.labels?.length !== 1 ||
        !fieldset.contains(label) || input.matches('[aria-label],[aria-labelledby],[aria-describedby],[role],[autocomplete]') ||
        (requireEmpty && input.checked) || (input.type === 'checkbox' && input.required)) return;
    const title = text(label).trim().toLowerCase();
    const value = input.getAttribute('value')?.trim().toLowerCase();
    if (!title || title.length > 80 || !value || value.length > 80 ||
        unsafe.test([input.id, input.title, title, value].join(' ')) ||
        labels.includes(title) || values.includes(value)) return;
    labels.push(title);
    values.push(value);
  }
  if (labels.some((label,i) => values.some((v,j) => i !== j && v === label))) return;
  return { members, labels, match, signature: JSON.stringify([legend, context, first.name, first.type,
    first.form?.action, labels, members.map(el => [el.value, el.id, el.required])]) };
}
