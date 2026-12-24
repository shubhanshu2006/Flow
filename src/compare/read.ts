// Serialized by chrome.scripting. Do not close over module variables.
export function readSource(url: string, separateLines = false) {
  if (location.href !== url || !document.body || window !== window.top) return null;
  const chunks: string[] = [];
  const facts: [string,string][] = [];
  const groups = new Map<Element, string[]>();
  let length = 0;
  let visited = 0;
  let partial = false;
  function visit(node: Node, depth: number, owner?: Element) {
    if (partial) return;
    if (++visited > 10000 || depth > 64 || length >= 60000) { partial = true; return; }
    if (node instanceof Text) {
      if (node.length > 60000 - length) partial = true;
      const value = node.data.slice(0, 60000 - length).replace(/\s+/g, ' ').trim();
      if (value) {
        chunks.push(value);
        length += value.length + 1;
        if (owner) groups.get(owner)!.push(value);
      }
      return;
    }
    if (!(node instanceof Element)) return;
    if (node.matches('script,style,noscript,template,form,input,textarea,select,button,iframe,object,canvas,svg,dialog,[contenteditable],[hidden],[inert],[aria-hidden="true" i],[role="textbox" i],[role="combobox" i],[role="form" i],[role="password" i]')) return;
    const style = getComputedStyle(node);
    if (style.display === 'none' || style.visibility !== 'visible' || style.opacity === '0' ||
        style.contentVisibility === 'hidden') return;
    const boundary = separateLines && node.matches('p,div,section,article,li,tr,br,h1,h2,h3,h4,h5,h6');
    if (boundary && chunks.length && chunks.at(-1) !== '\n') { chunks.push('\n'); length += 2; }
    if (!separateLines && node.matches('dt,dd,td,th,h1')) {
      groups.set(node, []);
      owner = node;
    }
    for (const child of node.childNodes) {
      visit(child, depth + 1, owner);
      if (partial) break;
    }
    if (boundary && chunks.length && chunks.at(-1) !== '\n') { chunks.push('\n'); length += 2; }
  }
  visit(document.body, 0);
  for (const [element, parts] of groups) {
    if (facts.length >= 40) { partial = true; break; }
    const sibling = element.nextElementSibling;
    const heading = element.localName === 'h1';
    const definition = element.localName === 'dt' && sibling?.localName === 'dd';
    const row = element.matches('th,td') && element.parentElement?.localName === 'tr' &&
      !element.previousElementSibling && sibling?.localName === 'td' && !sibling.nextElementSibling;
    if (!heading && !definition && !row) continue;
    const key = heading ? 'Main heading' : parts.join(' ').replace(/:$/, '').trim();
    const value = heading ? parts.join(' ') : sibling && groups.get(sibling)?.join(' ');
    if (key && value) {
      if (key.length > 80 || value.length > 240) partial = true;
      else facts.push([key, value]);
    }
  }
  return { title: document.title.slice(0,240), text: chunks.join(' ').slice(0,60000), facts, partial };
}
