import { expect, it } from 'vitest';
import { findDates,validDate } from '../../src/deadlines/parse';
import { calendar, resolve, type EventDraft } from '../../src/deadlines/calendar';

const base: EventDraft = {title:'Registration',date:'2027-01-25',time:'23:59',zone:'Asia/Kolkata',occurrence:'',reminder:'P1D'};
it('finds dates, preserves evidence and never guesses month order or a missing year', () => {
  const text = 'Applications close on 25 January 2027 at 11:59 PM.\nInterviews begin on February 2nd, 2027.\nDeadline 03/04/2027\nApply by 4 May\nExam 13/05/2027\nStart 12/31/2027';
  const {events} = findDates(text,'Listing');
  expect(events.map(e => e.date)).toEqual(['2027-01-25','2027-02-02','','','2027-05-13','2027-12-31']);
  expect(events[0]).toMatchObject({title:'Applications close',time:'23:59',zone:''});
  expect(events[2]?.excerpt).toContain('03/04/2027');
  expect(events[3]?.notice).toMatch(/Year missing/);
  expect(validDate('2027-02-29')).toBe(false);
  expect(validDate('2028-02-29')).toBe(true);
  expect(findDates('No dates here','Page').events).toHaveLength(0);
});

it('handles midnight, noon, ISO timestamps, numeric offsets and uncertain abbreviations', () => {
  const {events} = findDates('2027-01-01T15:00Z\nSep 1, 2027 at noon UTC\n25 Dec 2027 at 12 AM IST\n2027-02-02 21:45 UTC+05:30','Event');
  expect(events.map(e => [e.time,e.zone])).toEqual([['15:00','UTC'],['12:00','UTC'],['00:00',''],['21:45','+05:30']]);
  expect(resolve(base).utc).toBe('2027-01-25T18:29:00.000Z');
  expect(resolve({...base,zone:'+05:30'}).utc).toBe(resolve(base).utc);
  expect(findDates('Registration closes at 9 PM UTC on June 5, 2027','').events[0])
    .toMatchObject({title:'Registration closes',time:'21:00',zone:'UTC',date:'2027-06-05'});
  for (const zone of ['IST','','+14:30','unknown']) expect(resolve({...base,zone}).error).toBeTruthy();
});

it('rejects clock gaps and requires a choice for a repeated local hour', () => {
  const ny = {...base,zone:'America/New_York'};
  expect(resolve({...ny,date:'2027-03-14',time:'02:30'}).error).toMatch(/does not exist/);
  const fold = {...ny,date:'2027-11-07',time:'01:30'};
  const result = resolve(fold);
  expect(result.choices).toEqual(['2027-11-07T05:30:00.000Z','2027-11-07T06:30:00.000Z']);
  expect(() => calendar([fold])).toThrow(/twice/);
  expect(resolve({...fold,occurrence:result.choices[1]!}).utc).toBe(result.choices[1]);
});

it('escapes text, folds by UTF-8 bytes and exports date-only values without time shifts', () => {
  const title = '東京'.repeat(25) + ', test; path\\more\r\nEND:VEVENT';
  const ics = calendar([{...base,title,time:''},base],'https://user:private@example.test/path?q=token#hidden');
  for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  expect(ics.match(/\r\nEND:VEVENT\r\n/g)).toHaveLength(2);
  expect(ics.replaceAll('\r\n ','')).toContain('\\, test\\; path\\\\more\\nEND:VEVENT');
  expect(ics).toContain('DTSTART;VALUE=DATE:20270125');
  expect(ics).toContain('DTSTART:20270125T182900Z');
  expect(ics).toContain('TRIGGER:-P1D');
  expect(ics).toContain('URL:https://example.test/path\r\n');
  expect(ics).not.toMatch(/token|private|hidden/);
  expect(() => calendar([])).toThrow();
});

it('caps and deduplicates repeated evidence', () => {
  expect(findDates('May 5, 2027\nMay 5, 2027','Page').events).toHaveLength(1);
  const many = findDates(Array.from({length:41},(_,i) => 'Event ' + i + ': 2027-01-01').join('\n'),'');
  expect(many.partial).toBe(true);
  expect(many.events).toHaveLength(40);
});
