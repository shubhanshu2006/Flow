import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import { send, theme, type Settings } from "../../core/protocol";
import "../../ui/pages.css";

function Options() {
  const [prefs, setPrefs] = useState<Settings>();
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    void send({ version: 1, type: "preferences" }).then((r) =>
      r.ok ? setPrefs(r.settings) : setMessage(r.error),
    );
  }, []);
  return (
    <article className="settings"><header>FLOW · PREFERENCES</header>
      <h1>Flow settings</h1>
      <label>
        Palette appearance 
        <select
          disabled={!prefs || saving}
          value={prefs?.theme ?? "system"}
          onChange={async (e) => {
            setSaving(true);
            const r = await send({
              version: 1,
              type: "save",
              theme: theme.parse(e.target.value),
            });
            if (r.ok) setPrefs(r.settings);
            setMessage(r.ok ? "Preference saved." : r.error);
            setSaving(false);
          }}
        >
          <option value="system">System</option>
          <option value="light">Light</option>
          <option value="dark">Dark</option>
        </select>
      </label>
      <p role="status">{message}</p>
      <h2>Site access</h2>
      <p>
        Open Flow on an HTTP or HTTPS page to inspect its structure. Access is
        temporary and applies to the invoked tab. Chrome manages site access in
        the extension’s details.
      </p>
      <h2>Keyboard shortcut</h2>
      <p>
        Customize the palette shortcut at{" "}
        <code>chrome://extensions/shortcuts</code>.
      </p>
    </article>
  );
}
createRoot(document.getElementById("root")!).render(<Options />);
