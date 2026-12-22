import {
  allowed,
  defaults,
  request,
  response,
  settings,
  type Reply,
  type Request,
} from "../core/protocol";

import { attachmentBroker } from "../vault/broker";
import { previewBroker } from "../core/preview";
import { comparisonBroker } from "../compare/broker";

export default defineBackground(() => {
  const broker = attachmentBroker();
  const tables = previewBroker("tables", broker.isEnrolled);
  const deadlines = previewBroker("deadlines", broker.isEnrolled);
  const compare = comparisonBroker(broker.isEnrolled);
  const restricted = chrome.storage.local.setAccessLevel({
    accessLevel: "TRUSTED_CONTEXTS",
  });
  async function preferences() {
    await restricted;
    const stored = await chrome.storage.local.get("settings");
    return settings.safeParse(stored.settings).data ?? defaults;
  }
  async function open(tab?: chrome.tabs.Tab): Promise<Reply> {
    const target =
      tab ??
      (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0];
    if (target?.id == null || !/^https?:\/\//i.test(target.url ?? "")) {
      return {
        ok: false,
        error: "Open a regular HTTP or HTTPS webpage, then invoke Flow there.",
      };
    }
    try {
      const prefs = await preferences();
      const [injection] = await chrome.scripting.executeScript({
        target: { tabId: target.id, frameIds: [0] },
        files: ["palette.js"],
      });
      if (!injection?.documentId) throw new Error();
      broker.enroll(target.id, injection.documentId);
      return response.parse(
        await chrome.tabs.sendMessage(
          target.id,
          { version: 1, type: "show", settings: prefs },
          { documentId: injection.documentId },
        ),
      );
    } catch {
      return {
        ok: false,
        error:
          "Flow could not open here. Check site access or try a regular webpage.",
      };
    }
  }
  async function handle(message: Request): Promise<Reply> {
    if (message.type === "open") return open();
    if (message.type === "save") {
      await restricted;
      await chrome.storage.local.set({
        settings: { version: 1, theme: message.theme },
      });
    }
    return { ok: true, settings: await preferences() };
  }
  chrome.runtime.onMessage.addListener((raw, sender, respond) => {
    if (raw?.type === "images.open") {
      if (Object.keys(raw).length !== 1 || sender.id !== chrome.runtime.id || sender.frameId !== 0 ||
          sender.tab?.id == null || !sender.documentId || !broker.isEnrolled(sender.tab.id, sender.documentId)) {
        respond({ ok: false });
        return false;
      }
      void chrome.tabs.create({ url: chrome.runtime.getURL("images.html") })
        .then(() => respond({ ok: true }), () => respond({ ok: false }));
      return true;
    }
    if (raw?.type === "compare.add" || raw?.type === "compare.claim") {
      void compare(raw, sender).then(respond, () => respond({ ok: false }));
      return true;
    }
    if (raw?.type === "deadlines.open" || raw?.type === "deadlines.take") {
      void deadlines(raw, sender).then(respond, () => respond({ ok: false }));
      return true;
    }
    if (raw?.type === "tables.open" || raw?.type === "tables.take") {
      void tables(raw, sender).then(respond, () => respond({ ok: false }));
      return true;
    }
    if (typeof raw?.type === "string" && raw.type.startsWith("vault.")) {
      void broker.handle(raw, sender).then(respond, () => respond({ ok: false }));
      return true;
    }
    const parsed = request.safeParse(raw);
    if (
      !parsed.success ||
      !allowed(parsed.data.type, sender, chrome.runtime.getURL(""))
    ) {
      respond({ ok: false, error: "Request denied." });
      return false;
    }
    void handle(parsed.data).then(respond, () =>
      respond({ ok: false, error: "Local settings are unavailable." }),
    );
    return true;
  });
  chrome.commands.onCommand.addListener(async (name, tab) => {
    if (name !== "open-palette") return;
    const result = await open(tab);
    if (tab?.id != null) {
      await chrome.action.setBadgeText({
        tabId: tab.id,
        text: result.ok ? "" : "!",
      });
      await chrome.action.setTitle({
        tabId: tab.id,
        title: result.ok ? "Flow" : result.error,
      });
    }
  });
});
