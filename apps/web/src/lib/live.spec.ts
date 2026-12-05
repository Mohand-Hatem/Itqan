import { describe, expect, it } from "vitest";
import { refreshFor } from "./live";

describe("refreshFor", () => {
  it("a new note refreshes notifications, plus requests/analytics or lesson questions when relevant", () => {
    expect(refreshFor({ type: "quiz_closed" })).toEqual([["notifications"]]);
    expect(refreshFor({ type: "device_request_opened" })).toEqual([["notifications"], ["requests"], ["analytics"]]);
    expect(refreshFor({ type: "lesson_question" })).toEqual([["notifications"], ["lesson-questions"]]);
    expect(refreshFor(null)).toEqual([["notifications"]]);
  });
});
