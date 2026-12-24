import { validDate } from './parse';

export const reminders = {
  '': 'None', PT15M: '15 minutes before', PT1H: '1 hour before', P1D: '1 day before', P7D: '1 week before',
};
export interface EventDraft {
  title: string; date: string; time: string; zone: string;
  occurrence: string; reminder: keyof typeof reminders;
}
export type Resolution = { error: string; choices: string[]; utc?: string };
const fail = (error: string, choices: string[] = []): Resolution => ({error,choices});

function possibilities(wall: number, zone: string) {
  const offset = /^([+-])(\d{2}):([0-5]\d)$/.exec(zone);
  if (offset) {
    const minutes = Number(offset[2]) * 60 + Number(offset[3]);
    if (minutes > 840) throw Error();
    return [wall - (offset[1] === '-' ? -1 : 1) * minutes * 60000];
  }
  if (zone === 'UTC') return [wall];
  if (!zone.includes('/')) throw Error();
  const formatter = new Intl.DateTimeFormat('en-GB', { timeZone:zone, hourCycle:'h23',
    year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit' });
  function local(ms:number) {
    const parts = Object.fromEntries(formatter.formatToParts(ms).map(p => [p.type,Number(p.value)]));
    return Date.UTC(parts.year!,parts.month!-1,parts.day!,parts.hour!,parts.minute!,parts.second!);
  }
  // Sample both sides of a clock change, then round-trip every proposed instant.
  const valid = new Set<number>();
  for (const hours of [-36,0,36]) {
    const probe = wall + hours * 3600000;
    const candidate = wall - (local(probe) - probe);
    if (local(candidate) === wall) valid.add(candidate);
  }
  return [...valid].sort((a,b) => a-b);
}

export function resolve(event: EventDraft): Resolution {
  if (!event.title.trim() || event.title.length > 160) return fail('Enter a title up to 160 characters.');
  if (!validDate(event.date)) return fail('Choose a valid date from 1900 through 2199.');
  if (!Object.hasOwn(reminders,event.reminder)) return fail('Choose a reminder.');
  if (!event.time) return {error:'',choices:[]};
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(event.time)) return fail('Choose a valid time.');
  const wall = Date.parse(event.date + 'T' + event.time + ':00Z');
  try {
    const choices = possibilities(wall,event.zone.trim()).map(ms => new Date(ms).toISOString());
    if (!choices.length) return fail('This local time does not exist after the clock change. Choose another time.');
    if (choices.length > 1 && !choices.includes(event.occurrence))
      return fail('This time occurs twice. Choose which occurrence you mean.', choices);
    return {error:'',choices,utc:choices.length === 1 ? choices[0] : event.occurrence};
  } catch { return fail('Choose a time zone or enter an offset such as +05:30.'); }
}

function escapeText(s: string) {
  return s.replace(/[\u0000-\u0009\u000b\u000c\u000e-\u001f\u007f]/g,'')
    .replace(/([\\;,])/g,'\\$1').replace(/\r\n?|\n/g,'\\n');
}
function fold(line: string) {
  let length = 0, out = '';
  for (const c of line) {
    const code = c.codePointAt(0)!;
    const width = code <= 127 ? 1 : code <= 2047 ? 2 : code <= 65535 ? 3 : 4;
    if (length + width > 75) { out += '\r\n '; length = 1; }
    length += width;
    out += c;
  }
  return out;
}
const stamp = (iso: string) => iso.replace(/[-:]/g,'').replace(/\.\d+Z$/,'Z');

export function calendar(events: EventDraft[], source?:string) {
  if (!events.length || events.length > 40) throw Error('Select between 1 and 40 events.');
  const url = source ? new URL(source) : null;
  if (url && !['http:','https:'].includes(url.protocol)) throw Error('Unsupported source.');
  const now = stamp(new Date().toISOString());
  const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Flow//Deadlines//EN','CALSCALE:GREGORIAN'];
  for (const event of events) {
    const result = resolve(event);
    if (result.error) throw Error(result.error);
    lines.push('BEGIN:VEVENT','UID:' + crypto.randomUUID() + '@flow.local','DTSTAMP:' + now,
      result.utc ? 'DTSTART:' + stamp(result.utc) : 'DTSTART;VALUE=DATE:' + event.date.replaceAll('-',''),
      'SUMMARY:' + escapeText(event.title.trim()));
    if (url) lines.push('URL:' + url.origin + url.pathname);
    if (event.reminder) lines.push('BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:-' + event.reminder,
      'DESCRIPTION:' + escapeText(event.title.trim()),'END:VALARM');
    lines.push('END:VEVENT');
  }
  return [...lines,'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}
