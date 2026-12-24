import { expect, it } from 'vitest';
import { headings, project, serialize } from '../../src/tables/data';
import { snapshot, type Table } from '../../src/tables/protocol';
import { strFromU8, unzipSync } from 'fflate';
import { workbook } from '../../src/tables/workbook';

const table: Table = { header: true, index: 1, rows: [
  ['Code','Code',''], ['001','A','東京'], ['001','B','東京'],
] };
it('assigns stable headings and deduplicates after projecting columns', () => {
  expect(headings(table,true)).toEqual(['Code','Code (2)','Column 3']);
  const data = project(table,true,[0,2],true,'https://example.test/');
  expect(data.rows).toEqual([['001','東京','https://example.test/']]);
  expect(JSON.parse(serialize(data,'json'))).toEqual([{Code:'001','Column 3':'東京','Source URL':'https://example.test/'}]);
  expect(project(table,false,[0],false).rows.length).toBe(3);
});
it('protects spreadsheet exports and escapes markdown syntax', () => {
  const data = { columns: ['@x','q'], rows: [['=1+1','a,"b"'],[' +cmd','<a>|*']] };
  expect(serialize(data,'csv')).toBe("\uFEFF\"'@x\",\"q\"\r\n\"'=1+1\",\"a,\"\"b\"\"\"\r\n\"' +cmd\",\"<a>|*\"\r\n");
  expect(serialize(data,'md')).toContain('&lt;a&gt;\\|\\*');
  const sheet = strFromU8(unzipSync(workbook(data))['xl/worksheets/sheet1.xml']!);
  expect(sheet).toContain('t="inlineStr"');
  expect(sheet).toContain('>=1+1</t>');
  expect(sheet).not.toContain('<f>');
});
it('rejects ragged, oversized and malformed snapshots', () => {
  const sample = { source:'https://example.test/', skipped:0, tables:[table] };
  expect(snapshot.safeParse(sample).success).toBe(true);
  for (const rows of [[['a'],['a','b']], [['x'],['y'.repeat(8193)]], Array(64).fill(['x'.repeat(8000)])])
    expect(snapshot.safeParse({ ...sample,tables:[{ ...table,rows }] }).success).toBe(false);
});
