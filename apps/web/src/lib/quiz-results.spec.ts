import type { QuizResponse, QuizResultsAttempt } from "@itqan/shared";
import { describe, expect, it } from "vitest";
import { filterAttempts, resultsRequest, reviewOf, secondsLeft } from "./quiz-results";

const NOW = new Date("2026-12-04T12:00:00Z");
const attempt = (state: QuizResultsAttempt["state"], id = state): QuizResultsAttempt => ({
  attemptId: id,
  membershipId: "m1",
  student: { name: "Mariam", email: "m@x.test" },
  attemptNo: 1,
  state,
  startedAt: "2026-12-04T11:30:00Z",
  deadlineAt: "2026-12-04T12:00:00Z",
  submittedAt: state === "live" ? null : "2026-12-04T11:50:00Z",
  score: state === "live" ? null : 5,
  maxScore: 10,
  passed: state === "live" ? null : true,
  otherDevices: [],
});
const quiz = (over: Partial<QuizResponse>) =>
  ({ reviewMode: "full", reviewReleaseAt: null, closesAt: null, gradesReleasedAt: null, ...over }) as QuizResponse;

describe("filterAttempts", () => {
  const all = [attempt("live"), attempt("submitted"), attempt("auto")];
  it("keeps everything, the running ones, or the handed-in ones", () => {
    expect(filterAttempts(all, "all")).toHaveLength(3);
    expect(filterAttempts(all, "live").map((a) => a.state)).toEqual(["live"]);
    expect(filterAttempts(all, "done").map((a) => a.state)).toEqual(["submitted", "auto"]);
  });
});

describe("secondsLeft", () => {
  it("counts whole seconds up to the deadline and stops at zero", () => {
    expect(secondsLeft("2026-12-04T12:08:12Z", NOW.getTime())).toBe(492);
    expect(secondsLeft("2026-12-04T12:00:00.400Z", NOW.getTime())).toBe(1);
    expect(secondsLeft("2026-12-04T11:59:00Z", NOW.getTime())).toBe(0);
  });
});

describe("reviewOf", () => {
  it("says nothing opens when the review shows the grade only", () => {
    expect(reviewOf(quiz({ reviewMode: "grade", closesAt: "2026-12-04T20:00:00Z" }), NOW)).toEqual({ kind: "gradeOnly" });
  });
  it("takes the review time, else the closing time, else the manual release, as the API does", () => {
    expect(reviewOf(quiz({ reviewReleaseAt: "2026-12-05T10:00:00Z", closesAt: "2026-12-04T20:00:00Z" }), NOW)).toEqual({
      kind: "at",
      at: "2026-12-05T10:00:00Z",
    });
    expect(reviewOf(quiz({ closesAt: "2026-12-04T20:00:00Z" }), NOW)).toEqual({ kind: "at", at: "2026-12-04T20:00:00Z" });
    expect(reviewOf(quiz({ gradesReleasedAt: "2026-12-04T11:00:00Z" }), NOW)).toEqual({ kind: "open" });
    expect(reviewOf(quiz({}), NOW)).toEqual({ kind: "onRelease" });
  });
  it("is open once that time has passed", () => {
    expect(reviewOf(quiz({ reviewReleaseAt: "2026-12-04T11:00:00Z" }), NOW)).toEqual({ kind: "open" });
  });
});

describe("resultsRequest", () => {
  it("sends the extra minutes, the device and the review", () => {
    expect(resultsRequest({ kind: "extend", attemptId: "a1", minutes: 5 })).toEqual(["/attempts/a1/extend", { extraMinutes: 5 }]);
    expect(resultsRequest({ kind: "move", attemptId: "a1", deviceId: "d2" })).toEqual(["/attempts/a1/move-device", { newDeviceId: "d2" }]);
    expect(resultsRequest({ kind: "openReview", quizId: "q1" })).toEqual(["/quizzes/q1/open-review", {}]);
  });
});
