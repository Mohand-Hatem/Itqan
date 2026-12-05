"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { ANALYTICS_KEY } from "./analytics";
import { LESSON_QUESTIONS_KEY } from "./lesson-questions";
import { NOTES_KEY } from "./notifications";
import { REQUESTS_KEY } from "./requests";

// docs/08-frontend.md "Real-time" (step 9.3): one EventSource per tab, opened by the dashboard shell.

/** The queries a `notification.created` event makes stale. */
export function refreshFor(note: { type?: string } | null): (readonly string[])[] {
  if (note?.type === "device_request_opened") return [NOTES_KEY, REQUESTS_KEY, ANALYTICS_KEY];
  if (note?.type === "lesson_question") return [NOTES_KEY, LESSON_QUESTIONS_KEY];
  return [NOTES_KEY];
}

export function useLiveEvents() {
  const client = useQueryClient();
  useEffect(() => {
    const stream = new EventSource("/api/sse");
    const refresh = (keys: (readonly string[])[]) => keys.forEach((queryKey) => client.invalidateQueries({ queryKey }));
    const onNote = (e: MessageEvent<string>) => {
      let note: { type?: string } | null;
      try {
        note = JSON.parse(e.data);
      } catch {
        note = null; // a bad payload still refreshes the bell
      }
      refresh(refreshFor(note));
    };
    // The stream (re)connected: anything missed while it was down shows up now.
    const onConnected = () => refresh([NOTES_KEY]);
    // This device was revoked or the session ended: a full load, so nothing of the old session stays.
    const revoked = () => window.location.replace("/login?reason=revoked");
    stream.addEventListener("notification.created", onNote);
    stream.addEventListener("connected", onConnected);
    stream.addEventListener("device_revoked", revoked);
    stream.addEventListener("session_terminated", revoked);
    // A sixth tab took this one's place (5 streams per user): stop, or the tabs would keep
    // pushing each other out. This tab still refreshes on focus.
    stream.addEventListener("stream_closed", () => stream.close());
    return () => stream.close();
  }, [client]);
}
