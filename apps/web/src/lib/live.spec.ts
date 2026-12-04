import { describe, expect, it } from "vitest";
import { refreshFor } from "./live";

describe("refreshFor", () => {
  it("a new note refreshes the notifications, plus the requests when it is about one", () => {
    expect(refreshFor({ type: "quiz_closed" })).toEqual([["notifications"]]);
    expect(refreshFor({ type: "device_request_opened" })).toEqual([["notifications"], ["requests"]]);
    expect(refreshFor(null)).toEqual([["notifications"]]);
  });
});
