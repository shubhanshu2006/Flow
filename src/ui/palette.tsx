import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Command } from "cmdk";
import { inspectPage } from "../core/context";
import { search } from "../core/commands";
import type { Settings } from "../core/protocol";
import { Icon } from "./Icon";
import css from "./palette.css?inline";

function Palette({ close }: { close: () => void }) {
  const [summary, setSummary] = useState(() => inspectPage(document));
  const [query, setQuery] = useState("");
  const [result, setResult] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
    let timer: number | undefined;
    const observer = new MutationObserver(() => {
      if (timer !== undefined) return;
      timer = window.setTimeout(() => {
        timer = undefined;
        setSummary(inspectPage(document));
      }, 150);
    });
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["type", "href"],
    });
    return () => {
      observer.disconnect();
      clearTimeout(timer);
    };
  }, []);
  const items = search(summary, query);
  return (
    <div
      className="backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Flow command palette"
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Escape") {
            e.preventDefault();
            close();
          }
          if (e.key === "Tab") {
            e.preventDefault();
            input.current?.focus();
          }
        }}
      >
        <Command label="Flow commands" shouldFilter={false} loop>
          <header>
            <strong>Flow</strong>
            <kbd>esc</kbd>
          </header>
          <div className="search"><Icon name="search"/><Command.Input
            ref={input}
            value={query}
            onValueChange={(v) => {
              setQuery(v);
              setResult("");
            }}
            placeholder="Search commands…"
            aria-label="Search commands"
          />
          </div>
          <Command.List aria-label="Available commands">
            {items.map((item) => (
              <Command.Item
                key={item.id}
                value={item.id}
                onSelect={async () => {
                  const current = inspectPage(document);
                  setSummary(current);
                  if (!item.applicable(current)) {
                    setResult("Page changed. Choose another command.");
                    return;
                  }
                  const message = await item.run(current);
                  if (message === null) close();
                  else setResult(message + (current.truncated ? " · Partial scan" : ""));
                }}
              >
                <span><Icon name={item.id}/></span>{item.name}<Icon name="enter"/>
              </Command.Item>
            ))}
            {!items.length && <p>No matching commands</p>}
          </Command.List>
        </Command>
        <footer aria-live="polite">{result || <><kbd>↑</kbd> <kbd>↓</kbd> Navigate　 <kbd>↵</kbd> Run command</>}</footer>
      </section>
    </div>
  );
}

export function mountPalette(settings: Settings) {
  const previous = document.activeElement;
  const host = document.createElement("div");
  for (const [key, value] of Object.entries({
    all: "initial",
    position: "fixed",
    inset: "0",
    display: "block",
    "z-index": "2147483647",
  })) {
    host.style.setProperty(key, value, "important");
  }
  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = css;
  const container = document.createElement("div");
  container.dataset.theme = settings.theme;
  shadow.append(style, container);
  document.documentElement.append(host);
  const root = createRoot(container);
  function dispose() {
    observer.disconnect();
    root.unmount();
    host.remove();
    if (previous instanceof HTMLElement && previous.isConnected)
      previous.focus({ preventScroll: true });
  }
  const observer = new MutationObserver(() => {
    if (!host.isConnected) dispose();
  });
  observer.observe(document.documentElement, { childList: true });
  root.render(<Palette close={dispose} />);
  return () => {
    if (!host.isConnected) return false;
    shadow.querySelector("input")?.focus();
    return true;
  };
}
