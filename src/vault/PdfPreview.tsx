import { useEffect, useRef, useState } from 'react';
import type { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';


export default function PdfPreview({ file }: { file: File }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState('Rendering first page…');
  useEffect(() => {
    let disposed = false;
    let task: ReturnType<typeof getDocument> | undefined;
    async function render() {
      const data = await file.arrayBuffer();
      const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
      if (disposed || !canvas.current) return;
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
      task = pdfjs.getDocument({ data, useWasm: false, useWorkerFetch: false, disableFontFace: true,
        maxImageSize: 8000000, canvasMaxAreaInBytes: 32000000, stopAtErrors: true });
      const pdf = await task.promise;
      const page = await pdf.getPage(1);
      if (disposed || !canvas.current) return;
      const size = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: Math.min(1.5, 900 / size.width, 1200 / size.height) });
      canvas.current.width = Math.ceil(viewport.width); canvas.current.height = Math.ceil(viewport.height);
      await page.render({ canvas: canvas.current, viewport }).promise;
      if (!disposed) setStatus('Page 1 of ' + pdf.numPages);
    }
    void render().catch(() => { if (!disposed) setStatus('Preview unavailable. Download the file to open it.'); });
    return () => { disposed = true; void task?.destroy(); };
  }, [file]);
  return <><canvas ref={canvas} aria-label="PDF first page" style={{ maxWidth: '100%' }}/><p role="status">{status}</p></>;
}
