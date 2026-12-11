import { afterEach, describe, expect, it } from "vitest";
import { FcmService } from "./fcm.service.js";
import { notificationPushUrl, PUSH_NOTIFICATION_TYPES } from "./push-tokens.service.js";

const ENV_KEYS = [
  "FIREBASE_PROJECT_ID",
  "FIREBASE_CLIENT_EMAIL",
  "FIREBASE_PRIVATE_KEY",
  "FIREBASE_WEB_API_KEY",
  "FIREBASE_WEB_AUTH_DOMAIN",
  "FIREBASE_WEB_MESSAGING_SENDER_ID",
  "FIREBASE_WEB_APP_ID",
  "FIREBASE_VAPID_KEY",
] as const;

describe("FcmService & notificationPushUrl (unit)", () => {
  const saved: Record<string, string | undefined> = {};
  for (const k of ENV_KEYS) saved[k] = process.env[k];

  afterEach(() => {
    for (const k of ENV_KEYS) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  });

  it("reports disabled when Firebase env variables are missing", () => {
    for (const k of ENV_KEYS) delete process.env[k];
    const fcm = new FcmService();
    expect(fcm.isConfigured()).toBe(false);
    expect(fcm.getClientConfig()).toEqual({ enabled: false, config: null });
  });

  it("reports enabled with full web config when all Firebase env variables are set", () => {
    process.env["FIREBASE_PROJECT_ID"] = "itqan-dev";
    process.env["FIREBASE_CLIENT_EMAIL"] = "fcm@itqan-dev.iam.gserviceaccount.com";
    process.env["FIREBASE_PRIVATE_KEY"] = "-----BEGIN PRIVATE KEY-----\\nabc\\n-----END PRIVATE KEY-----";
    process.env["FIREBASE_WEB_API_KEY"] = "AIzaSyTest";
    process.env["FIREBASE_WEB_AUTH_DOMAIN"] = "itqan-dev.firebaseapp.com";
    process.env["FIREBASE_WEB_MESSAGING_SENDER_ID"] = "1234567890";
    process.env["FIREBASE_WEB_APP_ID"] = "1:1234567890:web:abcdef";
    process.env["FIREBASE_VAPID_KEY"] = "BTestVapidKey";

    const fcm = new FcmService();
    expect(fcm.isConfigured()).toBe(true);
    expect(fcm.getClientConfig()).toEqual({
      enabled: true,
      config: {
        apiKey: "AIzaSyTest",
        authDomain: "itqan-dev.firebaseapp.com",
        projectId: "itqan-dev",
        messagingSenderId: "1234567890",
        appId: "1:1234567890:web:abcdef",
        vapidKey: "BTestVapidKey",
      },
    });
  });

  it("returns no-op send result when unconfigured", async () => {
    for (const k of ENV_KEYS) delete process.env[k];
    const fcm = new FcmService();
    const res = await fcm.sendToTokens(["token-12345678901234567890"], {
      type: "grade_released",
      title: "Quiz 1",
      body: "Released",
      url: "/learn/exams",
    });
    expect(res).toEqual({ sent: 0, invalidTokens: [] });
  });

  it("maps notification types to safe relative deep links by role", () => {
    expect(notificationPushUrl("student", "grade_released", { quizId: "q-1" })).toBe("/learn/exams/q-1");
    expect(notificationPushUrl("student", "exam_opening", { quizId: "q-2" })).toBe("/learn/exams/q-2");
    expect(notificationPushUrl("student", "course_access", { courseId: "c-1" })).toBe("/learn/courses/c-1");
    expect(notificationPushUrl("student", "device_request_decided")).toBe("/learn/notifications");
    expect(notificationPushUrl("teacher", "device_request_opened")).toBe("/requests");
    expect(notificationPushUrl("assistant", "quiz_closed", { quizId: "q-3" })).toBe("/quizzes/q-3/results");
    expect(notificationPushUrl("teacher", "other")).toBe("/notifications");
  });

  it("includes all FR-N03 push-eligible notification types", () => {
    expect(PUSH_NOTIFICATION_TYPES.has("grade_released")).toBe(true);
    expect(PUSH_NOTIFICATION_TYPES.has("exam_opening")).toBe(true);
    expect(PUSH_NOTIFICATION_TYPES.has("course_access")).toBe(true);
    expect(PUSH_NOTIFICATION_TYPES.has("device_request_decided")).toBe(true);
    expect(PUSH_NOTIFICATION_TYPES.has("device_request_opened")).toBe(true);
    expect(PUSH_NOTIFICATION_TYPES.has("quiz_closed")).toBe(true);
    expect(PUSH_NOTIFICATION_TYPES.has("announcement")).toBe(false);
  });
});
