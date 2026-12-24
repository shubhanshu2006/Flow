import { classify, keys } from './match';
import { inspectGroup, type Group } from './groups';
import { formDelivery, type Contact } from './messages';

type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
interface Target { input: Control; form: HTMLFormElement | null; route: string; signature: string; group?: Group }
const targets = new Map<string, Target>();
let tracking: AbortController | undefined;
// React can mirror a controlled textarea's value into its child text node.
// Stop at controls so that their contents never become matching evidence.
function text(el: Element | null) {
  if (!el) return '';
  const skip = 'input,textarea,select,button,script,style,[contenteditable]';
  if (el.matches(skip)) return '';
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: node => node instanceof Element && node.matches(skip)
      ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });
  let result = '';
  let count = 0;
  while (walker.nextNode()) {
    if (++count > 128) return ' '.repeat(241);
    const node = walker.currentNode;
    if (node instanceof Text) result += node.data.slice(0, 241);
    if (result.length > 240) return result;
  }
  return result.trim();
}
function available(input: Control) {
  // A visible text input may only be the search box for a custom picker.
  // Its value does not establish which item the application selected.
  if (input.isContentEditable || input.matches('[list],[aria-autocomplete],[aria-haspopup],[aria-activedescendant]') ||
      input.closest('[aria-disabled="true" i],[aria-readonly="true" i],[role="combobox" i],[role="listbox" i],[role="spinbutton" i],[role="searchbox" i],[contenteditable="true" i]')) return false;
  if (!input.isConnected || input.ownerDocument !== document || ('readOnly' in input && input.readOnly) || ('multiple' in input && input.multiple) ||
      input.matches(':disabled') || input.closest('[hidden],[inert],[aria-hidden=true]') ||
      !input.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) ||
      getComputedStyle(input).visibility !== 'visible' ||
      !input.offsetWidth || !input.offsetHeight) return false;
  return true;
}
function inspect(input: Control, requireEmpty = true) {
  if (!available(input)) return;
  if (input instanceof HTMLInputElement && ['radio','checkbox'].includes(input.type)) {
    const group = inspectGroup(input, text, available, requireEmpty);
    if (group) return { group, match: group.match, signature: group.signature };
    return;
  }
  const refs = (attr: string) => (input.getAttribute(attr) ?? '').split(/\s+/).filter(Boolean)
    .map(id => text(document.getElementById(id)));
  const labels = [...Array.from(input.labels ?? [], text), input.getAttribute('aria-label') ?? '', ...refs('aria-labelledby')];
  const hints = [input.name, input.id, input.getAttribute('placeholder') ?? ''];
  const context = [input.title, ...refs('aria-describedby'), text(input.closest('fieldset')?.querySelector('legend') ?? null),
    input.form?.id, input.form?.name].join(' ');
  const auto = input.getAttribute('autocomplete') ?? '';
  const match = classify(input.type, auto, labels, hints, context);
  if (!match || (requireEmpty && input.value !== '')) return;
  if (input instanceof HTMLSelectElement && input.options.length > 500) return;
  const options = input instanceof HTMLSelectElement ? Array.from(input.options, o =>
    [o.value, o.label, o.matches(':disabled'), !!o.closest('[hidden]')]) : null;
  const constraints = ['maxlength','minlength','pattern','min','max','step'].map(a => input.getAttribute(a));
  return { match, signature: JSON.stringify([input.type, labels, hints, context, auto, constraints,
    options, input.required, input.form?.action]) };
}

export async function proposeForm() {
  tracking?.abort();
  tracking = new AbortController();
  targets.clear();
  const fields: Contact[] = [];
  const walker = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_ELEMENT);
  for (let i = 0; i < 5000 && walker.nextNode(); i++) {
    const input = walker.currentNode;
    if (!(input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement || input instanceof HTMLSelectElement)) continue;
    const info = inspect(input);
    if (!info) continue;
    const token = crypto.randomUUID();
    fields.push({ token, ...info.match });
    targets.set(token, { input, form: input.form, route: location.href, signature: info.signature, group: info.group });
    for (const member of info.group?.members ?? [input]) {
      member.addEventListener('input', () => targets.delete(token), { once: true, signal: tracking.signal });
      member.addEventListener('change', () => targets.delete(token), { once: true, signal: tracking.signal });
    }
    if (fields.length > keys.length) break;
  }
  const unique = fields.filter(f => fields.filter(other => other.key === f.key).length === 1);
  if (!unique.length || fields.length > keys.length) return 'No unambiguous empty profile fields. Fill manually.';
  try {
    const reply = await chrome.runtime.sendMessage({ type: 'vault.form', fields: unique });
    if (reply?.ok) return 'Review profile fields in the Flow vault tab.';
  } catch { /* Worker unavailable. */ }
  return 'Reopen Flow on this page to try again.';
}

function resolveValue(input: Control, value: string) {
  if (input instanceof HTMLSelectElement) {
    const normalize = (s: string) => s.trim().toLowerCase();
    const options = Array.from(input.options);
    const matches = options.filter(o => normalize(o.label) === normalize(value));
    const option = matches[0];
    if (matches.length !== 1 || !option?.value || option.matches(':disabled') || option.closest('[hidden]') ||
        options.some(o => o !== option && (o.value === option.value || normalize(o.value) === normalize(value)))) return;
    return option.value;
  }
  if ((input.maxLength >= 0 && value.length > input.maxLength) || value.length < input.minLength) return;
  const probe = input.cloneNode() as HTMLInputElement | HTMLTextAreaElement;
  probe.value = value;
  if (probe.value === value && probe.validity.valid) return value;
}

function unchanged(target: Target, requireEmpty: boolean) {
  const current = inspect(target.input, requireEmpty);
  if (location.href !== target.route || target.input.form !== target.form ||
      current?.signature !== target.signature ||
      target.group?.members.some((member,i) => current.group?.members[i] !== member)) return;
  return current;
}

export async function receiveForm(raw: unknown) {
  const { edits } = formDelivery.parse(raw);
  const batch = edits.map(edit => ({ edit, target: targets.get(edit.token) }));
  const applied = batch.map(({ edit, target }) => {
    if (!targets.delete(edit.token)) return false;
    if (!target) return false;
    const current = unchanged(target, true);
    if (current?.match.key !== edit.key || current.match.reason !== edit.reason) return false;
    const group = current.group;
    const input = group ? group.members[group.labels.indexOf(edit.value.trim().toLowerCase())] : target.input;
    if (!input) return false;
    const value = group ? input.value : resolveValue(input, edit.value);
    if (value === undefined) return false;
    if (group && input instanceof HTMLInputElement) input.checked = true;
    else input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return { input, value };
  });
  tracking?.abort();
  targets.clear();
  await new Promise(resolve => setTimeout(resolve, 150));
  return batch.map(({ target }, i) => {
    const result = applied[i];
    if (!result || !target) return 'Skipped';
    const { input, value } = result;
    if (!unchanged(target, false) || input.value !== value ||
        target.group?.members.some(member => member.checked !== (member === input))) return 'Changed by site';
    if (!input.validity.valid || input.getAttribute('aria-invalid') === 'true') return 'Invalid';
    return target.group ? 'Selected locally' : 'Filled';
  });
}
