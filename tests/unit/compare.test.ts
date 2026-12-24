import { expect, it } from 'vitest';
import { request, snapshot, type Snapshot } from '../../src/compare/protocol';
import { comparison, snippets } from '../../src/compare/results';

it('searches literally with case folding and bounded snippets', () => {
  expect(snippets('Hello A+B (1) World', 'a+b (1)')[0]?.match).toBe('A+B (1)');
  expect(snippets('東京'.repeat(20), '東京')).toHaveLength(10);
  expect(snippets('one two', '  ')).toHaveLength(0);
});
it('aligns shared field names and keeps missing and repeated values distinct', () => {
  const page: Snapshot = { title:'',text:'',partial:false,facts:[['Color','Blue'],['Size','S'],['Size','M']] };
  const rows = comparison([page,{...page,facts:[['color','Blue'],['Price','10']]}]);
  expect(rows.map(r => r.different)).toEqual([false,true,true]);
  expect(rows[1]?.values).toEqual([['S','M'],[]]);
});
it('rejects arbitrary tab selection and oversized text', () => {
  expect(request.safeParse({type:'compare.add',tab:1}).success).toBe(false);
  expect(request.safeParse({type:'compare.claim',ticket:'bad'}).success).toBe(false);
  expect(snapshot.safeParse({title:'',text:'x'.repeat(60001),facts:[],partial:false}).success).toBe(false);
});
