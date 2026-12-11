"use client";

import type {
  DeletePushTokenResponseDto,
  FirebaseWebConfig,
  PushConfigResponseDto,
  RegisterPushTokenResponseDto,
} from "@itqan/shared";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { fetchApi } from "./browser-api";

export const PUSH_CONFIG_KEY = ["push-config"] as const;
const TOKEN_STORAGE_KEY = "itqan.sites.push.token";
const SW_PATH = "/firebase-messaging-sw.js";
const FIREBASE_CLIENT_APP_NAME = "itqan-sites-push";

export type BrowserPushStatus =
  | "loading"
  | "unavailable"
  | "unsupported"
  | "denied"
  | "enabled"
  | "off";

export function isPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    Boolean(window.isSecureContext) &&
    "Notification" in window &&
    "serviceWorker" in navigator &&
    "PushManager" in window
  );
}

export function readStoredPushToken(): string | null {
  try {
    return typeof window !== "undefined" ? window.localStorage.getItem(TOKEN_STORAGE_KEY) : null;
  } catch {
    return null;
  }
}

export function writeStoredPushToken(token: string | null): void {
  try {
    if (typeof window === "undefined") return;
    if (token) window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage quota or private-mode failures.
  }
}

async function getFirebaseMessaging(config: FirebaseWebConfig) {
  const [{ getApps, initializeApp }, { getMessaging }] = await Promise.all([
    import("firebase/app"),
    import("firebase/messaging"),
  ]);
  const existing = getApps().find((a) => a.name === FIREBASE_CLIENT_APP_NAME);
  const app =
    existing ??
    initializeApp(
      {
        apiKey: config.apiKey,
        authDomain: config.authDomain,
        projectId: config.projectId,
        messagingSenderId: config.messagingSenderId,
        appId: config.appId,
      },
      FIREBASE_CLIENT_APP_NAME,
    );
  return getMessaging(app);
}

/**
 * Request notification permission, register the service worker, obtain an FCM token,
 * and register it with the API bound to the student's active device.
 */
export async function enableBrowserPush(
  config: FirebaseWebConfig,
): Promise<"enabled" | "denied"> {
  const permission =
    Notification.permission === "granted"
      ? "granted"
      : await Notification.requestPermission();
  if (permission !== "granted") {
    writeStoredPushToken(null);
    return "denied";
  }

  const registration = await navigator.serviceWorker.register(SW_PATH, { scope: "/" });
  await navigator.serviceWorker.ready;

  const messaging = await getFirebaseMessaging(config);
  const { getToken } = await import("firebase/messaging");
  const token = await getToken(messaging, {
    vapidKey: config.vapidKey,
    serviceWorkerRegistration: registration,
  });
  if (!token) {
    throw new Error("Could not acquire FCM registration token.");
  }

  await fetchApi<RegisterPushTokenResponseDto>("/push-tokens", { token }, "POST");
  writeStoredPushToken(token);
  return "enabled";
}

/** Unregister the current browser's FCM token from the API and Firebase Messaging. */
export async function disableBrowserPush(config?: FirebaseWebConfig | null): Promise<void> {
  const token = readStoredPushToken();
  writeStoredPushToken(null);

  if (token) {
    try {
      await fetchApi<DeletePushTokenResponseDto>("/push-tokens/remove", { token }, "POST");
    } catch {
      // Best-effort cleanup; ignore network errors during sign-out or disable.
    }
  }

  if (config && isPushSupported()) {
    try {
      const messaging = await getFirebaseMessaging(config);
      const { deleteToken } = await import("firebase/messaging");
      await deleteToken(messaging);
    } catch {
      // Token may already be absent or expired locally.
    }
  }
}

export function derivePushStatus(opts: {
  supported: boolean;
  configLoading: boolean;
  serverEnabled: boolean;
  permission: NotificationPermission | "unsupported";
  hasStoredToken: boolean;
}): BrowserPushStatus {
  if (!opts.supported || opts.permission === "unsupported") return "unsupported";
  if (opts.configLoading) return "loading";
  if (!opts.serverEnabled) return "unavailable";
  if (opts.permission === "denied") return "denied";
  if (opts.permission === "granted" && opts.hasStoredToken) return "enabled";
  return "off";
}

export function useBrowserPush() {
  const [supported, setSupported] = useState(true);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const [hasToken, setHasToken] = useState(false);
  const [busy, setBusy] = useState(false);

  const configQuery = useQuery({
    queryKey: PUSH_CONFIG_KEY,
    queryFn: () => fetchApi<PushConfigResponseDto>("/push-tokens/config"),
    staleTime: 5 * 60_000,
    retry: false,
  });

  useEffect(() => {
    const ok = isPushSupported();
    setSupported(ok);
    setPermission(ok ? Notification.permission : "unsupported");
    setHasToken(Boolean(readStoredPushToken()));
  }, []);

  const status = derivePushStatus({
    supported,
    configLoading: configQuery.isLoading,
    serverEnabled: Boolean(configQuery.data?.enabled && configQuery.data.config),
    permission,
    hasStoredToken: hasToken,
  });

  const enable = useCallback(async (): Promise<"enabled" | "denied" | "error"> => {
    const cfg = configQuery.data?.config;
    if (!cfg || !isPushSupported()) return "error";
    setBusy(true);
    try {
      const result = await enableBrowserPush(cfg);
      setPermission(Notification.permission);
      setHasToken(result === "enabled");
      return result;
    } catch {
      setPermission(Notification.permission);
      return "error";
    } finally {
      setBusy(false);
    }
  }, [configQuery.data?.config]);

  const disable = useCallback(async (): Promise<void> => {
    setBusy(true);
    try {
      await disableBrowserPush(configQuery.data?.config);
      setHasToken(false);
    } finally {
      setBusy(false);
    }
  }, [configQuery.data?.config]);

  return { status, busy, enable, disable };
}
