// Everything that only exists inside the Android and iOS apps. On the web each call does nothing.
import { Capacitor, registerPlugin } from "@capacitor/core";

export const isApp = Capacitor.isNativePlatform();

/** A short tap of feedback: "light" for navigation and choices, "success" or "warning" for results. */
export async function haptic(kind = "light") {
  if (!isApp) return;
  try {
    const { Haptics, ImpactStyle, NotificationType } = await import("@capacitor/haptics");
    if (kind === "light") await Haptics.impact({ style: ImpactStyle.Light });
    else await Haptics.notification({ type: kind === "success" ? NotificationType.Success : NotificationType.Warning });
  } catch {
    /* a phone without a vibration motor */
  }
}

/** Closes whatever is on top: an open dialog or menu. True if there was one. */
export function closeTopLayer(root = document) {
  const layers = root.querySelectorAll('[role="dialog"], [role="menu"]');
  const top = layers[layers.length - 1];
  if (!top) return false;
  const close = top.querySelector('[aria-label^="Close"]');
  if (close) close.click();
  else top.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  return true;
}

// Pages reached from the bottom bar: back from one of these leaves the app, as Android users expect.
const ROOTS = /^\/(dashboard|login)\/?$/;

/** "11 17 32", the form the theme colours are kept in, as "#0b1120". */
export function toHex(channels) {
  const parts = channels.trim().split(/\s+/).map(Number);
  return parts.length === 3 && parts.every((n) => n >= 0 && n <= 255) ? `#${parts.map((n) => n.toString(16).padStart(2, "0")).join("")}` : "";
}

export async function initNative() {
  if (!isApp) return;
  document.documentElement.classList.add("is-app", `is-${Capacitor.getPlatform()}`);
  await import("./native.css");
  const [{ App }, { SplashScreen }, { StatusBar, Style }, { Keyboard }, { Browser }] = await Promise.all([
    import("@capacitor/app"),
    import("@capacitor/splash-screen"),
    import("@capacitor/status-bar"),
    import("@capacitor/keyboard"),
    import("@capacitor/browser"),
  ]);

  App.addListener("backButton", ({ canGoBack }) => {
    if (closeTopLayer()) return;
    if (canGoBack && !ROOTS.test(window.location.pathname)) window.history.back();
    else App.minimizeApp();
  });

  // The system bars follow the app's own theme, which can differ from the phone's.
  const windowColor = registerPlugin("WindowColor");
  const paintSystemBars = () => {
    const root = document.documentElement;
    StatusBar.setStyle({ style: root.classList.contains("dark") ? Style.Dark : Style.Light }).catch(() => {});
    if (Capacitor.getPlatform() === "android") {
      const color = toHex(getComputedStyle(root).getPropertyValue("--surface"));
      if (color) windowColor.set({ color }).catch(() => {});
    }
  };
  new MutationObserver(paintSystemBars).observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
  paintSystemBars();

  // The bottom bar steps aside while the keyboard is up.
  Keyboard.addListener("keyboardWillShow", () => document.documentElement.classList.add("keyboard-open"));
  Keyboard.addListener("keyboardWillHide", () => document.documentElement.classList.remove("keyboard-open"));

  // Links to other sites open in the system browser, not inside the app.
  document.addEventListener(
    "click",
    (event) => {
      const link = event.target.closest?.("a[href]");
      if (!link || !/^https?:$/.test(link.protocol) || link.origin === window.location.origin) return;
      event.preventDefault();
      Browser.open({ url: link.href });
    },
    true
  );

  requestAnimationFrame(() => requestAnimationFrame(() => SplashScreen.hide({ fadeOutDuration: 200 })));
}
