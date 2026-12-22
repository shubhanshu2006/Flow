import type { Summary } from "./context";

interface Command {
  id: string;
  name: string;
  keywords: string;
  applicable: (s: Summary) => boolean;
  // A null result transfers focus to another surface and dismisses the palette.
  run: (s: Summary) => string | Promise<string | null>;
}

import { proposeAttachment } from "../vault/targets";
import { proposeForm } from "../forms/targets";
export const commands: readonly Command[] = [
  {
    id: "uploads",
    name: "Inspect file inputs",
    keywords: "upload document attachment",
    applicable: (s) => s.uploads > 0,
    run: (s) => `File inputs: ${s.uploads}`,
  },
  {
    id: "attach",
    name: "Attach a saved document",
    keywords: "resume upload vault file",
    applicable: (s) => s.uploads > 0,
    run: proposeAttachment,
  },
  {
    id: "forms",
    name: "Inspect form controls",
    keywords: "fields forms input",
    applicable: (s) => s.forms + s.fields > 0,
    run: (s) => `Forms: ${s.forms} · Controls: ${s.fields}`,
  },
  {
    id: "fill",
    name: "Fill profile fields",
    keywords: "contact form name email phone address education",
    applicable: (s) => s.fields > s.uploads,
    run: proposeForm,
  },
  {
    id: "tables",
    name: "Count tables",
    keywords: "table data structure",
    applicable: (s) => s.tables > 0,
    run: (s) => `Tables: ${s.tables}`,
  },
  {
    id: "export",
    name: "Export a table",
    keywords: "excel spreadsheet xlsx csv json markdown download",
    applicable: (s) => s.tables > 0,
    run: async () => {
      try {
        const reply = await chrome.runtime.sendMessage({ type: "tables.open" });
        if (reply?.ok) return "Choose a table in the export tab.";
      } catch { /* Extension context expired. */ }
      return "Reopen Flow on this page to export a table.";
    },
  },
  {
    id: "summary",
    name: "Inspect page structure",
    keywords: "summary links overview",
    applicable: () => true,
    run: (s) =>
      `Forms: ${s.forms} · Controls: ${s.fields} · File inputs: ${s.uploads} · Tables: ${s.tables} · Links: ${s.links}`,
  },
  {
    id: "deadlines",
    name: "Find deadlines",
    keywords: "calendar events dates reminders schedule export ics",
    applicable: () => true,
    run: async () => {
      try {
        const reply = await chrome.runtime.sendMessage({ type: "deadlines.open" });
        if (reply?.ok) return null;
      } catch { /* Extension context expired. */ }
      return "Reopen Flow on this page to find deadlines.";
    },
  },
  {
    id: "images",
    name: "Resize and compress an image",
    keywords: "image tools convert photo jpeg jpg png webp quality dimensions",
    applicable: () => true,
    run: async () => {
      try {
        const reply = await chrome.runtime.sendMessage({ type: "images.open" });
        if (reply?.ok) return null;
      } catch { /* Extension context expired. */ }
      return "Reopen Flow to use image tools.";
    },
  },
  {
    id: "compare",
    name: "Add tab to search and compare",
    keywords: "tabs find differences compare pages",
    applicable: () => true,
    run: async () => {
      try {
        const reply = await chrome.runtime.sendMessage({ type: "compare.add" });
        if (reply?.ok) return null;
      } catch { /* Extension context expired. */ }
      return "Reopen Flow to add this page.";
    },
  },
];

export function search(summary: Summary, query: string) {
  const term = query.trim().toLowerCase();
  return commands
    .filter(
      (c) =>
        c.applicable(summary) &&
        (c.name + " " + c.keywords).toLowerCase().includes(term),
    )
    .sort(
      (a, b) =>
        Number(b.name.toLowerCase().startsWith(term)) -
        Number(a.name.toLowerCase().startsWith(term)),
    );
}
