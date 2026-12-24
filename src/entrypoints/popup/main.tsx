import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import { send } from "../../core/protocol";
import "../../ui/pages.css";

import { Icon } from "../../ui/Icon";
import "./popup.css";

function Popup() {
  const [shortcut, setShortcut] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    void chrome.commands
      .getAll()
      .then((all) =>
        setShortcut(
          all.find((c) => c.name === "open-palette")?.shortcut ||
            "Assign a shortcut at chrome://extensions/shortcuts",
        ),
      );
  }, []);
  return (
    <div className="popup">
      <h1><span className="brand"/>Flow</h1>
      <button className="launch"
        onClick={async () => {
          const result = await send({ version: 1, type: "open" });
          if (result.ok) window.close();
          else setMessage(result.error);
        }}
      >
        <Icon name="search"/>Open command palette<Icon name="arrow"/>
      </button>
      <div className="keys">{shortcut.includes("+") ? shortcut.split("+").map(key => <kbd key={key}>{key}</kbd>) : shortcut}</div>
      <nav>
      <a href={chrome.runtime.getURL("images.html")} target="_blank" rel="noreferrer"><Icon name="images"/>Image tools<Icon name="arrow"/></a>
      <a href={chrome.runtime.getURL("vault.html")} target="_blank" rel="noreferrer"><Icon name="vault"/>Profile and document vault<Icon name="arrow"/></a>
      <button onClick={() => void chrome.runtime.openOptionsPage()}>
        <Icon name="settings"/>Settings<Icon name="arrow"/>
      </button>
      </nav><footer>Runs locally on this device</footer>
      <p role="status">{message}</p>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<Popup />);
