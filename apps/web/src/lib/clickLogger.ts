import { getApiUrl } from "./api";

function serializeTarget(target: Element) {
  const text = (target.textContent || "").trim().slice(0, 120);
  return {
    tag: target.tagName.toLowerCase(),
    id: target.id || undefined,
    className: target.className || undefined,
    text: text || undefined,
    href: target instanceof HTMLAnchorElement ? target.href : undefined,
    type:
      target instanceof HTMLInputElement
        ? target.type
        : target instanceof HTMLButtonElement
          ? target.type
          : undefined
  };
}

function findClickableTarget(el: Element | null) {
  if (!el) return null;
  return el.closest(
    "button, a, [role='button'], input[type='button'], input[type='submit']"
  );
}

function sendLog(payload: Record<string, unknown>) {
  const url = `${getApiUrl()}/__log`;
  const body = JSON.stringify(payload);
  if (navigator.sendBeacon) {
    const blob = new Blob([body], { type: "application/json" });
    navigator.sendBeacon(url, blob);
    return;
  }
  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body
  }).catch(() => {});
}

export function initClickLogger() {
  if (!import.meta.env.DEV) return;
  if ((window as any).__clickLoggerReady) return;
  (window as any).__clickLoggerReady = true;

  document.addEventListener(
    "click",
    (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const clickable = findClickableTarget(target);
      if (!clickable) return;
      const data = serializeTarget(clickable);
      const payload = {
        type: "ui.click",
        message: "click",
        meta: data,
        ts: new Date().toISOString()
      };
      // log local and send to API
      // eslint-disable-next-line no-console
      console.log("[click]", payload);
      sendLog(payload);
    },
    true
  );
}
