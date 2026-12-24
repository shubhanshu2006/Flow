import { strToU8, zipSync } from 'fflate';
import type { Dataset } from './data';

const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const pkg = 'http://schemas.openxmlformats.org/package/2006/relationships';
const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
const xml = (body: string) => strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + body);
function column(index: number): string {
  return (index < 26 ? '' : column(Math.floor(index / 26) - 1)) + String.fromCharCode(65 + index % 26);
}
function encode(value: string) {
  const text = value.replace(/_x[0-9a-f]{4}_/gi, token => '_x005F_' + token.slice(1));
  return Array.from(text, char => {
    const n = char.codePointAt(0)!;
    if (n < 32 || n === 65534 || n === 65535 || (n >= 55296 && n <= 57343)) return '�';
    return char === '&' ? '&amp;' : char === '<' ? '&lt;' : char === '>' ? '&gt;' : char;
  }).join('');
}

// A single worksheet with inline strings only. No formula or external relationship is emitted.
export function workbook({ columns, rows }: Dataset) {
  const sheet = [columns, ...rows].map((row, r) =>
    '<row r="' + (r + 1) + '">' + row.map((cell, c) =>
      '<c r="' + column(c) + (r + 1) + '" t="inlineStr"><is><t xml:space="preserve">' +
      encode(cell) + '</t></is></c>').join('') + '</row>').join('');
  const widths = columns.map((name,i) => {
    const width = Math.min(56, Math.max(12, name.length, ...rows.slice(0,100).map(row => row[i]!.length)) + 3);
    return '<col min="' + (i+1) + '" max="' + (i+1) + '" width="' + width + '" customWidth="1"/>';
  }).join('');
  return zipSync({
    '[Content_Types].xml': xml('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="' + mime + 'sheet.main+xml"/>' +
      '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="' + mime + 'worksheet+xml"/></Types>'),
    '_rels/.rels': xml('<Relationships xmlns="' + pkg + '"><Relationship Id="rId1" Type="' +
      rel + '/officeDocument" Target="xl/workbook.xml"/></Relationships>'),
    'xl/workbook.xml': xml('<workbook xmlns="' + main + '" xmlns:r="' + rel +
      '"><sheets><sheet name="Flow" sheetId="1" r:id="rId1"/></sheets></workbook>'),
    'xl/_rels/workbook.xml.rels': xml('<Relationships xmlns="' + pkg +
      '"><Relationship Id="rId1" Type="' + rel + '/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'),
    'xl/worksheets/sheet1.xml': xml('<worksheet xmlns="' + main +
      '"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
      '<cols>' + widths + '</cols><sheetData>' + sheet + '</sheetData></worksheet>'),
  }, { level: 3 });
}
