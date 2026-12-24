// Reject contradictory native file metadata for the formats we can identify locally.
export async function checkFileHeader(file: File) {
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const text = String.fromCharCode(...head);
  const signatures: Record<string, boolean> = {
    'application/pdf': text.startsWith('%PDF-'),
    'image/png': [137,80,78,71,13,10,26,10].every((n,i) => head[i] === n),
    'image/jpeg': head[0] === 255 && head[1] === 216 && head[2] === 255,
    'image/gif': /^GIF8[79]a/.test(text),
    'image/webp': text.startsWith('RIFF') && text.slice(8) === 'WEBP',
  };
  const extensions: Record<string,string> = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg',
    jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };
  const expected = extensions[file.name.split('.').pop()?.toLowerCase() ?? ''];
  if ((expected && (!signatures[expected] || (file.type && file.type !== expected))) || signatures[file.type] === false)
    throw Error('File contents do not match the declared format.');
}
