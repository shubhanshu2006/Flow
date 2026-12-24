import { checkFileHeader } from '../vault/file-check';

export const formats = { 'image/jpeg':'jpg', 'image/png':'png', 'image/webp':'webp' } as const;
export type Format = keyof typeof formats;
export interface Options { width: number; height: number; type: Format; quality: number; limit?: number }
export class ImageIssue extends Error {}
export function dimensions(width: number, height: number) {
  if (![width,height].every(n => Number.isInteger(n) && n > 0 && n <= 8192) || width * height > 16000000)
    throw new ImageIssue('Use dimensions from 1 to 8192 pixels and at most 16 megapixels.');
}

// Bound the raster before asking the browser to allocate a decoded bitmap.
function preflight(view: DataView, type: Format) {
  const byte = (i: number) => view.getUint8(i);
  const word = (i: number) => view.getUint16(i);
  const tag = (i: number) => String.fromCharCode(byte(i), byte(i+1), byte(i+2), byte(i+3));
  const animated = () => { throw new ImageIssue('Animated images are unsupported. Choose a still image.'); };
  if (type === 'image/png' && tag(12) === 'IHDR') {
    dimensions(view.getUint32(16), view.getUint32(20));
    for (let p = 8; p + 12 <= view.byteLength; p += 12 + view.getUint32(p)) {
      if (tag(p+4) === 'acTL') animated();
      if (tag(p+4) === 'IDAT') return;
    }
  } else if (type === 'image/webp') {
    const u24 = (i: number) => view.getUint16(i,true) + byte(i+2) * 65536;
    switch (tag(12)) {
      case 'VP8X':
        if (byte(20) & 2) animated();
        return dimensions(u24(24)+1,u24(27)+1);
      case 'VP8L': {
        const bits = view.getUint32(21,true);
        return dimensions((bits & 16383)+1, ((bits >>> 14) & 16383)+1);
      }
      case 'VP8 ': return dimensions(view.getUint16(26,true) & 16383, view.getUint16(28,true) & 16383);
    }
  } else if (type === 'image/jpeg') {
    let p = 2;
    while (p + 4 <= view.byteLength && byte(p) === 255) {
      while (byte(p) === 255) p++;
      const marker = byte(p++);
      if ([0xc0,0xc1,0xc2].includes(marker)) return dimensions(word(p+5),word(p+3));
      const length = word(p);
      if (length < 2 || marker === 0xda) break;
      p += length;
    }
  }
  throw new ImageIssue('Unreadable image header. Choose a standard still JPEG, PNG or WebP.');
}

export async function openImage(file: File) {
  if (!Object.hasOwn(formats,file.type) || !file.size || file.size > 15 * 1024 * 1024)
    throw new ImageIssue('Choose a nonempty JPEG, PNG or WebP up to 15 MiB.');
  await checkFileHeader(file);
  preflight(new DataView(await file.arrayBuffer()), file.type as Format);
  const bitmap = await createImageBitmap(file, { imageOrientation:'from-image' });
  try {
    dimensions(bitmap.width,bitmap.height);
    return { width:bitmap.width, height:bitmap.height };
  } finally { bitmap.close(); }
}

export async function fitQuality(encode: (quality: number) => Promise<Blob>, quality: number, limit?: number) {
  const first = await encode(quality);
  if (!limit || first.size <= limit) return { blob:first, quality };
  let low = 40, high = quality - 1;
  let best: { blob: Blob; quality: number } | undefined;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const blob = await encode(mid);
    if (blob.size <= limit) { best = {blob,quality:mid}; low = mid + 1; }
    else high = mid - 1;
  }
  if (!best) throw new ImageIssue('Size limit not met at 40% quality. Reduce the dimensions or increase the limit.');
  return best;
}

export async function prepare(file: File, options: Options) {
  const {width,height,type,quality,limit} = options;
  dimensions(width,height);
  if (!Object.hasOwn(formats,type) || !Number.isInteger(quality) || quality < 40 || quality > 100 ||
      (limit !== undefined && (!Number.isSafeInteger(limit) || limit < 1))) throw new ImageIssue('Check the quality and file size limit.');
  const image = await createImageBitmap(file, { imageOrientation:'from-image' });
  const canvas = new OffscreenCanvas(width,height);
  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new ImageIssue('Image processing is unavailable in this browser.');
    if (type === 'image/jpeg') {
      ctx.fillStyle = '#fff';
      ctx.fillRect(0,0,width,height);
    }
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image,0,0,width,height);
  } finally { image.close(); }
  try {
    const encode = (q: number) => canvas.convertToBlob({type, quality:q/100});
    const result = type === 'image/png' ? {blob:await encode(100),quality:100} : await fitQuality(encode,quality,limit);
    if (result.blob.type !== type || !result.blob.size) throw new ImageIssue('The browser could not encode this format.');
    if (limit && result.blob.size > limit) throw new ImageIssue('Size limit not met. Reduce the dimensions or try JPEG or WebP.');
    const stem = file.name.replace(/\.[^.]*$/, '').replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,80) || 'image';
    const copy = new File([result.blob], stem + '-' + width + 'x' + height + '.' + formats[type], {type});
    const verified = await openImage(copy);
    if (verified.width !== width || verified.height !== height) throw new ImageIssue('The encoded dimensions could not be verified.');
    return { file:copy, quality:result.quality };
  } finally { canvas.width = canvas.height = 1; }
}
