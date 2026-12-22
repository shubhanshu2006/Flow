import { z } from "zod";

export const theme = z.enum(["system", "light", "dark"]);
export const settings = z.object({ version: z.literal(1), theme }).strict();
export const defaults: Settings = { version: 1, theme: "system" };
export type Settings = z.infer<typeof settings>;

export const request = z.discriminatedUnion("type", [
  z.object({ version: z.literal(1), type: z.literal("open") }).strict(),
  z.object({ version: z.literal(1), type: z.literal("preferences") }).strict(),
  z.object({ version: z.literal(1), type: z.literal("save"), theme }).strict(),
]);
export type Request = z.infer<typeof request>;
export const response = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), settings: settings.optional() }).strict(),
  z.object({ ok: z.literal(false), error: z.string().max(240) }).strict(),
]);
export type Reply = z.infer<typeof response>;
export const show = z
  .object({ version: z.literal(1), type: z.literal("show"), settings })
  .strict();

export function allowed(
  type: Request["type"],
  sender: chrome.runtime.MessageSender,
  origin: string,
) {
  if (sender.id !== chrome.runtime.id || (sender.frameId ?? 0) !== 0)
    return false;
  return (
    sender.url === origin + (type === "open" ? "popup.html" : "options.html")
  );
}

export async function send(message: Request): Promise<Reply> {
  try {
    return response.parse(await chrome.runtime.sendMessage(message));
  } catch {
    return {
      ok: false,
      error:
        "Flow could not reach its service worker. Reopen the extension and try again.",
    };
  }
}
