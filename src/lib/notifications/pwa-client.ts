"use client";

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export function isIosDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return (
    /iphone|ipad|ipod/i.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

export function isStandalonePwa(): boolean {
  if (typeof window === "undefined") return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    nav.standalone === true
  );
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function registerPortalServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }
  try {
    const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    await navigator.serviceWorker.ready;
    return reg;
  } catch {
    return null;
  }
}

export async function checkPushSubscriptionActive(): Promise<boolean> {
  if (
    typeof window === "undefined" ||
    !("serviceWorker" in navigator) ||
    !("PushManager" in window) ||
    !("Notification" in window)
  ) {
    return false;
  }
  if (Notification.permission !== "granted") return false;
  try {
    const reg = await registerPortalServiceWorker();
    if (!reg) return false;
    const sub = await reg.pushManager.getSubscription();
    return Boolean(sub);
  } catch {
    return false;
  }
}

export async function subscribeDeviceToWebPush(interactive = true): Promise<{
  ok: boolean;
  reason?: string;
  message: string;
}> {
  if (typeof window === "undefined") {
    return { ok: false, reason: "ssr", message: "" };
  }

  if (isIosDevice() && !isStandalonePwa()) {
    return {
      ok: false,
      reason: "ios-install-required",
      message:
        'On iPhone/iPad, tap Share then "Add to Home Screen" first, open the installed app, and tap Enable Alerts.',
    };
  }

  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    return {
      ok: false,
      reason: "unsupported",
      message: "In-app live updates are active. Your browser does not support Web Push.",
    };
  }

  if (Notification.permission === "denied") {
    return {
      ok: false,
      reason: "denied",
      message:
        "Notifications are blocked in your browser/device settings. Enable notifications to get updates when the app is closed.",
    };
  }

  if (!interactive && Notification.permission !== "granted") {
    return { ok: false, reason: "not-granted", message: "" };
  }

  try {
    const permission =
      Notification.permission === "granted"
        ? "granted"
        : await Notification.requestPermission();

    if (permission !== "granted") {
      return {
        ok: false,
        reason: "dismissed",
        message: "Permission not granted — in-app updates remain active.",
      };
    }

    const registration = await registerPortalServiceWorker();
    if (!registration) {
      return {
        ok: false,
        reason: "sw-failed",
        message: "Service worker could not register on this device.",
      };
    }

    const keyRes = await fetch("/api/push/subscribe", { cache: "no-store" });
    const keyData = (await keyRes.json()) as { configured?: boolean; publicKey?: string };
    if (!keyRes.ok || !keyData.publicKey) {
      return {
        ok: false,
        reason: "vapid-missing",
        message: "Push server key unavailable.",
      };
    }

    let sub = await registration.pushManager.getSubscription();
    if (!sub) {
      sub = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyData.publicKey),
      });
    }

    const saveRes = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subscription: sub.toJSON() }),
    });

    if (!saveRes.ok) {
      return {
        ok: false,
        reason: "save-failed",
        message: "Could not save device subscription. Try again.",
      };
    }

    return {
      ok: true,
      message:
        "Background Push Alerts enabled! You will now receive Governor updates even when the app is closed.",
    };
  } catch (err) {
    return {
      ok: false,
      reason: "error",
      message:
        err instanceof Error
          ? `Push setup failed: ${err.message}`
          : "Could not enable background push on this browser.",
    };
  }
}
