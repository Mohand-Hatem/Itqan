"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { ANNOUNCEMENTS_KEY } from "./announcements";
import { MY_COURSES_KEY } from "./student-courses";
import { STUDENT_NOTES_KEY } from "./notifications";

/** Query keys invalidated when a student receives `notification.created` over SSE. */
export function studentRefreshFor(note: { type?: string } | null): (readonly string[])[] {
  if (note?.type === "announcement") return [STUDENT_NOTES_KEY, ANNOUNCEMENTS_KEY];
  if (note?.type === "course_access") return [STUDENT_NOTES_KEY, MY_COURSES_KEY];
  return [STUDENT_NOTES_KEY];
}

/**
 * One EventSource('/api/sse') per open student tab (step 9.3 & 9.11, docs/08-frontend.md).
 * - `notification.created`: refreshes bell/inbox (and announcements or courses when relevant).
 * - `enrollment_terminated`: refreshes the student's enrolled courses immediately.
 * - `device_revoked`: full redirect to /blocked?reason=deviceRevoked.
 * - `session_terminated`: full redirect to /login?reason=revoked.
 * - `stream_closed`: stops reconnecting when a 6th tab took this one's slot.
 */
export function useStudentLiveEvents() {
  const client = useQueryClient();

  useEffect(() => {
    const stream = new EventSource("/api/sse");
    const invalidate = (keys: (readonly string[])[]) => {
      for (const queryKey of keys) void client.invalidateQueries({ queryKey });
    };

    const onNotification = (e: MessageEvent<string>) => {
      let parsed: { type?: string } | null;
      try {
        parsed = JSON.parse(e.data);
      } catch {
        parsed = null;
      }
      invalidate(studentRefreshFor(parsed));
    };

    const onConnected = () => invalidate([STUDENT_NOTES_KEY]);
    const onEnrollmentTerminated = () => invalidate([MY_COURSES_KEY, STUDENT_NOTES_KEY]);
    const onDeviceRevoked = () => window.location.replace("/blocked?reason=deviceRevoked");
    const onSessionTerminated = () => window.location.replace("/login?reason=revoked");
    const onStreamClosed = () => stream.close();

    stream.addEventListener("notification.created", onNotification);
    stream.addEventListener("connected", onConnected);
    stream.addEventListener("enrollment_terminated", onEnrollmentTerminated);
    stream.addEventListener("device_revoked", onDeviceRevoked);
    stream.addEventListener("session_terminated", onSessionTerminated);
    stream.addEventListener("stream_closed", onStreamClosed);

    return () => stream.close();
  }, [client]);
}
