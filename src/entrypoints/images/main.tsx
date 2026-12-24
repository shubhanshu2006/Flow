import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ImageEditor } from '../../images/Editor';
import './style.css';
import '../../ui/pages.css';

function ImageTools() {
  const [input,setInput] = useState<{file:File; id:string}>();
  return <>
    <header>FLOW · LOCAL IMAGE TOOLS</header>
    <h1>Resize and compress an image</h1>
    <p>Choose a still JPEG, PNG or WebP up to 15 MiB and 16 megapixels. Processing stays on this device.</p>
    <label>Choose image <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => {
      const file = e.target.files?.[0];
      setInput(file ? {file,id:crypto.randomUUID()} : undefined);
    }}/></label>
    {input && <ImageEditor key={input.id} file={input.file}/>}
  </>;
}
createRoot(document.getElementById('root')!).render(<ImageTools/>);
