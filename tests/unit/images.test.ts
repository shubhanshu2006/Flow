import { it, expect } from 'vitest';
import { dimensions, fitQuality, openImage } from '../../src/images/process';

it('bounds image allocations and rejects invalid dimensions', () => {
  expect(() => dimensions(4000,4000)).not.toThrow();
  for (const n of [0,-1,0.1,NaN,Infinity,8193]) expect(() => dimensions(n,10)).toThrow();
  expect(() => dimensions(4000,4001)).toThrow();
});

it('keeps the highest tested quality within the budget and rejects infeasible targets', async () => {
  const encode = async (quality:number) => new Blob([new Uint8Array(quality * 100)]);
  expect((await fitQuality(encode,95)).quality).toBe(95);
  expect((await fitQuality(encode,90,8000)).quality).toBe(80);
  expect((await fitQuality(encode,90,4000)).quality).toBe(40);
  await expect(fitQuality(encode,90,3999)).rejects.toThrow(/Size limit/);
});

it('rejects wrong signatures, animation and oversized dimensions before decoding', async () => {
  const image = (bytes:Uint8Array<ArrayBuffer>) => new File([bytes], 'input.png',{type:'image/png'});
  const data = new Uint8Array(60);
  await expect(openImage(image(data))).rejects.toThrow(/format/);
  data.set([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82]);
  const view = new DataView(data.buffer);
  view.setUint32(16,5000); view.setUint32(20,5000);
  await expect(openImage(image(data))).rejects.toThrow(/megapixels/);
  view.setUint32(16,100);
  data.set([97,99,84,76],37);
  await expect(openImage(image(data))).rejects.toThrow(/Animated/);
});
