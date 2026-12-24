// Run with node tests/manual-flow.mjs. Only synthetic pages are served.
import { createServer } from 'node:http';

createServer((request, response) => {
  if (!['/', '/b'].includes(request.url)) {
    response.writeHead(404).end();
    return;
  }
  const second = request.url === '/b';
  const model = second ? 'Birch' : 'Cedar';
  response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(`<!doctype html><html lang="en"><meta charset="utf-8">
    <title>Flow practice — ${model}</title>
    <style>body{max-width:660px;margin:4vh auto;font:18px/1.6 system-ui;color:#172843}
    label{display:block;margin:10px 0}input{font:inherit}td,th{padding:5px 18px;border:1px solid #abc}
    table{border-collapse:collapse}a{color:#065dab}</style>
    <h1>${model} laptop</h1>
    <a href="${second ? '/' : '/b'}" target="_blank" rel="noopener">Open other laptop in new tab</a>
    <table><thead><tr><th>Feature</th><th>Value</th></tr></thead><tbody>
    <tr><td>RAM</td><td>${second ? 16 : 8} GB</td></tr>
    <tr><td>Storage</td><td>512 GB</td></tr></tbody></table>
    <p>Application deadline: January 15, 2028</p>
    <h2>Practice application</h2>
    <p>No submissions. Refresh to clear your entries.</p>
    <form autocomplete="off" onsubmit="return false">
    <label>Full name <input name="name" autocomplete="name"></label>
    <label>Email <input type="email" name="email"></label>
    <label>Phone <input type="tel" name="phone"></label>
    <label>Photo <input type="file" accept="image/png"></label></form>
    <a id="sample" download="flow-sample.png">Download sample PNG</a>
    <script>
      const canvas = document.createElement('canvas');
      canvas.width = 800; canvas.height = 600;
      const ctx = canvas.getContext('2d');
      const gradient = ctx.createLinearGradient(0,0,800,600);
      gradient.addColorStop(0,'#144b90'); gradient.addColorStop(1,'#0aab92');
      ctx.fillStyle = gradient; ctx.fillRect(0,0,800,600);
      ctx.fillStyle = 'white'; ctx.font = 'bold 72px system-ui';
      ctx.fillText('Flow sample', 120, 320);
      document.querySelector('#sample').href = canvas.toDataURL();
    </script></html>`);
}).listen(4178, '127.0.0.1', () => console.log('Open http://127.0.0.1:4178/ in Chrome'));
