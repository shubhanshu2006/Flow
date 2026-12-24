import { z } from 'zod';

const candidate = z.strictObject({
  title: z.string().max(160), excerpt: z.string().max(400), date: z.string().max(10),
  time: z.string().max(5), zone: z.string().max(80), notice: z.string().max(240),
});
export const preview = z.strictObject({
  source: z.string().max(4096).regex(/^https?:\/\//), partial: z.boolean(), events: z.array(candidate).max(40),
});
export type Candidate = z.infer<typeof candidate>;
export type Preview = z.infer<typeof preview>;

const month = String.raw`(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?`;
const day = String.raw`\d{1,2}(?:st|nd|rd|th)?`;
const pattern = new RegExp(String.raw`\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}([/.-])\d{1,2}\1\d{4}|(?:${day} +${month}|${month} +${day})(?:,? +\d{4})?)(?=\b|T\d)`, 'gi');
const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const pad = (n: number) => String(n).padStart(2,'0');

export function validDate(value: string) {
  if (!/^(19|20|21)\d{2}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === value;
}

function parseDay(raw: string) {
  let date = raw;
  if (/^\d{1,2}[/.-]/.test(raw)) {
    const [a,b,y] = raw.split(/[/.-]/).map(Number);
    if (a! <= 12 && b! <= 12 && a !== b) return { date:'', notice:'Choose the date. Day and month order is ambiguous.' };
    const [d,m] = a! > 12 ? [a!,b!] : [b!,a!];
    date = y + '-' + pad(m!) + '-' + pad(d!);
  } else if (!/^\d{4}-/.test(raw)) {
    const [d,y] = raw.match(/\d+/g) ?? [];
    if (!y) return { date:'', notice:'Year missing. Enter the full date.' };
    const name = raw.toLowerCase().match(/[a-z]{3}/)?.[0] ?? '';
    date = y + '-' + pad(months.indexOf(name)+1) + '-' + pad(Number(d));
  }
  return validDate(date) ? { date, notice:'' } : { date:'', notice:'Invalid or unsupported date. Enter a valid date.' };
}

function parseClock(tail: string) {
  const match = /^[ ,]*(?:T(?=\d)|(?:at|by) +)?(?:(\d{1,2}):(\d{2})(?:[ ]*([ap])\.?m\.?)?|(\d{1,2})[ ]*([ap])\.?m\.?|(noon|midnight))(?=$|[^a-z0-9]|Z\b)/i.exec(tail);
  if (!match) return { time:'', zone:'', note:'' };
  const suffix = match[3] || match[5];
  let hour = match[6] ? (match[6].toLowerCase() === 'noon' ? 12 : 0) : Number(match[1] ?? match[4]);
  const minute = Number(match[2] ?? 0);
  if (minute > 59 || hour > 23 || (suffix && (hour < 1 || hour > 12)))
    return { time:'', zone:'', note:'Invalid time. Confirm the time or use an all-day event.' };
  if (suffix) hour = hour % 12 + (suffix.toLowerCase() === 'p' ? 12 : 0);
  const rest = tail.slice(match[0].length).replace(/^:00(?=Z|[ +-]|$)/,'').trimStart().replace(/^\(/,'');
  const offset = /^(?:(?:UTC|GMT) *)?([+-])(\d{1,2}):?(\d{2})\b/i.exec(rest);
  const named = /^[A-Za-z_]+(?:\/[A-Za-z_-]+){1,2}/.exec(rest);
  const zone = offset ? offset[1] + pad(Number(offset[2])) + ':' + offset[3] :
    named?.[0]?.slice(0,80) ?? (/^(?:UTC|GMT|Z)\b(?!\s*[+-])/i.test(rest) ? 'UTC' : '');
  return { time:pad(hour) + ':' + pad(minute), zone,
    note:!zone ? 'Choose a time zone. No unambiguous zone was detected.' : '' };
}

export function findDates(text: string, title: string) {
  const events: Candidate[] = [];
  const seen = new Set<string>();
  for (const line of text.split('\n')) {
    let previous = 0;
    for (const match of line.matchAll(pattern)) {
      const raw = match[0];
      const before = line.slice(Math.max(previous,match.index-140),match.index);
      const end = match.index + raw.length;
      previous = end;
      const tail = line.slice(end,end+120);
      const {date,notice} = parseDay(raw);
      const preceding = /(?:^|\s)(\d{1,2}(?::\d{2}(?: *[ap]\.?m\.?)?| *[ap]\.?m\.?)|noon|midnight)(?: +(?:UTC|GMT|[A-Z]{2,5}|[A-Za-z_]+\/[A-Za-z_]+|[+-]\d{2}:?\d{2}))? *,? +on +$/i.exec(before);
      const clock = parseClock(tail);
      const {time,zone,note} = preceding && !clock.time && !clock.note ? parseClock(preceding[0]) : clock;
      const prefix = preceding ? before.slice(0,preceding.index) : before;
      const label = prefix.split(/[.!?;] +/).at(-1)?.trim().replace(/(?:\b(?:on|by|at)|[:–—-])\s*$/i,'').trim();
      const excerpt = (before + raw + tail).trim().slice(0,400);
      const event = {title:(label || title.trim() || 'Deadline').slice(0,160),date,time,zone,excerpt,
        notice:[notice,note].filter(Boolean).join(' ')};
      const key = JSON.stringify(event);
      if (seen.has(key)) continue;
      if (events.length === 40) return {events, partial:true};
      seen.add(key);
      events.push(event);
    }
  }
  return {events, partial:false};
}
