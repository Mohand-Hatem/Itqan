import { describe, expect, it } from "vitest";
import { groupByDay, noteView, notesPath, type Note } from "./notifications";

const note = (over: Partial<Note>): Note => ({
  id: "n1",
  type: "device_request_opened",
  title: "Youssef",
  body: "",
  data: {},
  readAt: null,
  createdAt: "2026-12-04T10:00:00.000Z",
  ...over,
});

describe("notesPath", () => {
  it("asks for one page, unread only when filtered, from the cursor", () => {
    expect(notesPath({})).toBe("/notifications?limit=20");
    expect(notesPath({ unreadOnly: true, cursor: "c1" })).toBe("/notifications?limit=20&unreadOnly=true&cursor=c1");
    expect(notesPath({ limit: 4 })).toBe("/notifications?limit=4");
  });
});

describe("groupByDay", () => {
  // Days are the browser's local calendar days.
  const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).toISOString();
  const now = new Date(2026, 11, 4, 15);
  it("puts each note under today, yesterday, this week or older, keeping the order", () => {
    const list = [
      note({ id: "a", createdAt: at(4, 9) }),
      note({ id: "b", createdAt: at(4, 0, 10) }),
      note({ id: "c", createdAt: at(3, 23) }),
      note({ id: "d", createdAt: at(29 - 30, 12) }),
      note({ id: "e", createdAt: at(20 - 30, 12) }),
    ];
    expect(groupByDay(list, now).map((g) => [g.day, g.items.map((n) => n.id)])).toEqual([
      ["today", ["a", "b"]],
      ["yesterday", ["c"]],
      ["week", ["d"]],
      ["older", ["e"]],
    ]);
  });
  it("leaves out empty days", () => {
    expect(groupByDay([], now)).toEqual([]);
  });
});

describe("noteView", () => {
  it("a device change: the student's message, a link to requests and the decision buttons", () => {
    const v = noteView(
      note({ data: { requestId: "r1", requestType: "device_change", studentName: "Youssef", message: "My phone broke" } }),
    );
    expect(v).toEqual({
      kind: "device_change",
      title: ["device_change", { name: "Youssef" }],
      body: ["quote", { text: "My phone broke" }],
      href: "/requests",
      link: "openRequest",
      requestId: "r1",
    });
  });
  it("a request with no message gets the plain line; a general request has no decision buttons", () => {
    expect(noteView(note({ data: { requestId: "r2", requestType: "sign_out_other", studentName: "Mariam", message: null } })).body).toEqual([
      "sign_out_other",
      {},
    ]);
    expect(noteView(note({ data: { requestId: "r3", requestType: "general", studentName: "Omar", message: "Hi" } }))).toMatchObject({
      kind: "general",
      requestId: null,
    });
  });
  it("a lesson question and a closed quiz", () => {
    expect(
      noteView(note({ type: "lesson_question", data: { lessonTitle: "Lecture 2", studentName: "Omar", excerpt: "Why?" } })),
    ).toEqual({
      kind: "lesson_question",
      title: ["lesson_question", { lesson: "Lecture 2" }],
      body: ["asked", { name: "Omar", text: "Why?" }],
      href: "/questions",
      link: "answer",
      requestId: null,
    });
    expect(noteView(note({ type: "quiz_closed", data: { quizId: "q1", quizTitle: "Exam", submitted: 201, enrolled: 214 } }))).toEqual({
      kind: "quiz_closed",
      title: ["quiz_closed", { quiz: "Exam" }],
      body: ["quiz_closed", { submitted: 201, enrolled: 214 }],
      href: "/quizzes/q1/results",
      link: "openResults",
      requestId: null,
    });
  });
  it("a type this page does not know shows the stored title and body", () => {
    expect(noteView(note({ type: "something_new", title: "T", body: "B" }))).toEqual({
      kind: "other",
      title: null,
      body: null,
      href: null,
      link: null,
      requestId: null,
    });
  });
});
