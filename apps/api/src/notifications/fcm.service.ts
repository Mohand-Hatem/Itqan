import { Injectable, Logger } from "@nestjs/common";
import type { PushConfigResponseDto } from "@itqan/shared";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";

export type FcmPushPayload = {
  notificationId?: string;
  type: string;
  title: string;
  body: string;
  url: string;
};

export type FcmSendResult = {
  sent: number;
  invalidTokens: string[];
};

const INVALID_TOKEN_CODES = new Set([
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
]);

const FCM_BATCH_SIZE = 500;
const FIREBASE_APP_NAME = "itqan-fcm";

function envTrim(name: string): string {
  return (process.env[name] ?? "").trim();
}

@Injectable()
export class FcmService {
  private readonly logger = new Logger(FcmService.name);
  private app: App | null = null;

  /** True when the server-side Firebase Admin service account credentials are present. */
  isConfigured(): boolean {
    return Boolean(
      envTrim("FIREBASE_PROJECT_ID") &&
        envTrim("FIREBASE_CLIENT_EMAIL") &&
        envTrim("FIREBASE_PRIVATE_KEY"),
    );
  }

  /**
   * Public Firebase Web SDK config + VAPID key returned to authenticated browsers so Docker
   * images stay runtime-configurable without baking NEXT_PUBLIC_* build args.
   */
  getClientConfig(): PushConfigResponseDto {
    const projectId = envTrim("FIREBASE_PROJECT_ID");
    const apiKey = envTrim("FIREBASE_WEB_API_KEY");
    const authDomain = envTrim("FIREBASE_WEB_AUTH_DOMAIN");
    const messagingSenderId = envTrim("FIREBASE_WEB_MESSAGING_SENDER_ID");
    const appId = envTrim("FIREBASE_WEB_APP_ID");
    const vapidKey = envTrim("FIREBASE_VAPID_KEY");

    if (
      !this.isConfigured() ||
      !projectId ||
      !apiKey ||
      !authDomain ||
      !messagingSenderId ||
      !appId ||
      !vapidKey
    ) {
      return { enabled: false, config: null };
    }

    return {
      enabled: true,
      config: {
        apiKey,
        authDomain,
        projectId,
        messagingSenderId,
        appId,
        vapidKey,
      },
    };
  }

  private getApp(): App | null {
    if (!this.isConfigured()) return null;
    if (this.app) return this.app;

    const existing = getApps().find((a) => a.name === FIREBASE_APP_NAME);
    if (existing) {
      this.app = existing;
      return existing;
    }

    const projectId = envTrim("FIREBASE_PROJECT_ID");
    const clientEmail = envTrim("FIREBASE_CLIENT_EMAIL");
    const privateKey = envTrim("FIREBASE_PRIVATE_KEY").replace(/\\n/g, "\n");

    this.app = initializeApp(
      {
        credential: cert({ projectId, clientEmail, privateKey }),
      },
      FIREBASE_APP_NAME,
    );
    return this.app;
  }

  /**
   * Dispatches a data-only Web Push message to up to N FCM tokens (chunked at 500).
   * Returns how many succeeded and any permanently invalid tokens that should be pruned.
   * Never throws: delivery failures are logged so core transactions remain unaffected.
   */
  async sendToTokens(tokens: string[], payload: FcmPushPayload): Promise<FcmSendResult> {
    const uniqueTokens = [...new Set(tokens.filter((t) => t.trim().length > 0))];
    if (uniqueTokens.length === 0) {
      return { sent: 0, invalidTokens: [] };
    }

    const app = this.getApp();
    if (!app) {
      return { sent: 0, invalidTokens: [] };
    }

    const messaging = getMessaging(app);
    const data: Record<string, string> = {
      type: payload.type,
      title: payload.title,
      body: payload.body,
      url: payload.url,
      ...(payload.notificationId ? { notificationId: payload.notificationId } : {}),
    };

    let sent = 0;
    const invalidTokens: string[] = [];

    for (let i = 0; i < uniqueTokens.length; i += FCM_BATCH_SIZE) {
      const chunk = uniqueTokens.slice(i, i + FCM_BATCH_SIZE);
      try {
        const response = await messaging.sendEachForMulticast({
          tokens: chunk,
          data,
          webpush: {
            headers: {
              Urgency: "high",
            },
          },
        });
        sent += response.successCount;
        response.responses.forEach((res, idx) => {
          if (!res.success && res.error && INVALID_TOKEN_CODES.has(res.error.code)) {
            const badToken = chunk[idx];
            if (badToken) invalidTokens.push(badToken);
          }
        });
      } catch (err) {
        this.logger.warn(
          `FCM multicast failed for ${chunk.length} token(s): ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    return { sent, invalidTokens };
  }
}
