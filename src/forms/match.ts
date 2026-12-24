import { components } from '../vault/model';
export const keys = ['Full name', 'Email', 'Phone', 'Address', 'Education', 'Skills', ...components.Address, ...components.Education] as const;
type Key = typeof keys[number];
const aliases = new Map<string, Key>([
  ['address line 1','Address line 1'], ['address line 2','Address line 2'],
  ['city','City'], ['town','City'], ['state','State'], ['province','State'], ['state province','State'],
  ['zip','Postal code'], ['zip code','Postal code'], ['postal code','Postal code'], ['postcode','Postal code'],
  ['country','Country'], ['country name','Country'], ['graduation date','Graduation date'],
  ['date of graduation','Graduation date'],
  ['address','Address'], ['full address','Address'], ['street address','Address'],
  ['education','Education'], ['education history','Education'], ['educational background','Education'],
  ['full name','Full name'], ['fullname','Full name'], ['your name','Full name'],
  ['email','Email'], ['e mail','Email'], ['email address','Email'],
  ['phone','Phone'], ['phone number','Phone'], ['telephone','Phone'], ['mobile','Phone'], ['tel','Phone'],
]);
const normalize = (s: string) => s.normalize('NFKC').replace(/([a-z])([A-Z])/g,'$1 $2')
  .toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();

export function classify(type: string, autocomplete: string, labels: string[], hints: string[], context: string) {
  if (!['text','email','tel','textarea','date','select-one'].includes(type)) return;
  const evidence = [...labels, ...hints, context, autocomplete];
  if (evidence.some(s => s.length > 240 || /password|passcode|secret|otp|one time|verification|security|card|payment|billing|bank|cvv|cvc|pin|ssn|login|sign in|auth|code|recipient|emergency|reference|guardian|parent|spouse|first name|last name|surname|given name|user name|username/.test(normalize(s).replace(/^(postal|zip) ?code$/, '')))) return;
  const token = autocomplete.trim().toLowerCase();
  const explicit = new Map<string, Key>([['name','Full name'],['email','Email'],['tel','Phone'],['street-address','Address'],
    ['address-line1','Address line 1'],['address-line2','Address line 2'],['address-level2','City'],
    ['address-level1','State'],['postal-code','Postal code'],['country-name','Country'],['country','Country']]).get(token);
  if (token && token !== 'on' && !explicit) return;
  const lookup = (s: string) => aliases.get(normalize(s));
  const label = labels.map(lookup).find(Boolean);
  const candidates = new Set([explicit, label, ...labels.map(lookup), ...hints.map(lookup), lookup(type)].filter(Boolean));
  const key = explicit ?? label ?? hints.map(lookup).find(Boolean);
  if (!key || candidates.size !== 1) return;
  if (key !== 'Postal code' && evidence.some(s => /^(postal|zip) ?code$/.test(normalize(s)))) return;
  if (type === 'textarea' && key !== 'Address' && key !== 'Education') return;
  if ((type === 'date') !== (key === 'Graduation date')) return;
  if (type === 'select-one' && !['City','State','Country'].includes(key)) return;
  if (!['Full name','Email','Phone'].includes(key) && !explicit && !label) return;
  if (labels.some(s => s.trim() && !lookup(s) && !(key === 'Full name' && normalize(s) === 'name'))) return;
  return { key, reason: explicit ? 'Autocomplete' as const : label ? 'Label' as const : 'Field hint' as const };
}
