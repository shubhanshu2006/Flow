import { mountPalette } from "../ui/palette";
import { show } from "../core/protocol";
import { receiveAttachment } from "../vault/targets";
import { receiveForm } from "../forms/targets";

export default defineUnlistedScript(() => {
  const scope = globalThis as typeof globalThis & { flowInstalled?: boolean };
  if (scope.flowInstalled) return;
  scope.flowInstalled = true;
  let focusExisting: (() => boolean) | undefined;
  chrome.runtime.onMessage.addListener((raw, sender, reply) => {
    if (
      sender.id !== chrome.runtime.id ||
      sender.tab ||
      sender.url !== chrome.runtime.getURL("background.js")
    )
      return false;
    if (raw?.type === "vault.fill") {
      void receiveForm(raw).then(reply, () => reply(null));
      return true;
    }
    if (raw?.type === "vault.check" || raw?.type === "vault.deliver") {
      void receiveAttachment(raw).then(reply, () => reply("uncertain"));
      return true;
    }
    const parsed = show.safeParse(raw);
    if (!parsed.success) return false;
    if (!focusExisting?.()) focusExisting = mountPalette(parsed.data.settings);
    reply({ ok: true });
    return false;
  });
});
