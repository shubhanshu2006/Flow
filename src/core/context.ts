export function inspectPage(doc: Document, budget = 5000) {
  const summary = {
    forms: 0,
    fields: 0,
    uploads: 0,
    tables: 0,
    links: 0,
    truncated: false,
  };
  const walker = doc.createTreeWalker(
    doc.documentElement,
    NodeFilter.SHOW_ELEMENT,
  );
  let visited = 0;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (++visited > budget) {
      summary.truncated = true;
      break;
    }
    const el = node as Element;
    switch (el.localName) {
      case "form":
        summary.forms++;
        break;
      case "table":
        summary.tables++;
        break;
      case "a":
        if (el.hasAttribute("href")) summary.links++;
        break;
      case "input":
        if ((el as HTMLInputElement).type === "file") summary.uploads++;
        if ((el as HTMLInputElement).type !== "hidden") summary.fields++;
        break;
      case "select":
      case "textarea":
        summary.fields++;
        break;
    }
  }
  return summary;
}
export type Summary = ReturnType<typeof inspectPage>;
