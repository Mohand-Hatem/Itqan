import { describe, expect, it } from "vitest";
import { ApiError } from "./browser-api";
import { type Question, type QuestionDraft, draftOf, emptyDraft, groupBanks, questionBody, questionErrors, refusalField, withType } from "./questions";

const TF = { true: "صح", false: "خطأ" };
const draft = (over: Partial<QuestionDraft> = {}): QuestionDraft => ({
  type: "single",
  text: "The unit of magnetic flux density is:",
  options: [
    { text: "Tesla", isCorrect: true },
    { text: "Weber", isCorrect: false },
    { text: "", isCorrect: false },
    { text: "", isCorrect: false },
  ],
  marks: "1",
  difficulty: "medium",
  explanation: "",
  ...over,
});

describe("groupBanks (the bank list)", () => {
  it("puts the global banks first, then each course's banks under its name, in course order", () => {
    const banks = [
      { id: "b1", courseId: "c2", title: "Ch. 1: Magnetism", questionCount: 52 },
      { id: "b2", courseId: null, title: "Units and laws", questionCount: 64 },
      { id: "b3", courseId: "c1", title: "Ch. 1: Current", questionCount: 40 },
      { id: "b4", courseId: "gone", title: "Old bank", questionCount: 3 },
    ];
    const courses = [
      { id: "c1", title: "Physics, term 1" },
      { id: "c2", title: "Physics, term 2" },
    ];
    expect(groupBanks(banks, courses).map((g) => [g.courseId, g.title, g.banks.map((b) => b.id)])).toEqual([
      [null, null, ["b2"]],
      ["c1", "Physics, term 1", ["b3"]],
      ["c2", "Physics, term 2", ["b1"]],
      ["gone", null, ["b4"]],
    ]);
  });

  it("leaves out a group with no banks", () => {
    expect(groupBanks([{ id: "b1", courseId: "c1", title: "A", questionCount: 0 }], [{ id: "c1", title: "C" }])).toHaveLength(1);
  });
});

describe("emptyDraft and withType (the editor's type switch)", () => {
  it("starts as one correct answer with four empty choices, the first ticked", () => {
    const d = emptyDraft(TF);
    expect(d.type).toBe("single");
    expect(d.options.map((o) => o.isCorrect)).toEqual([true, false, false, false]);
  });

  it("true or false gets the two fixed choices, True ticked", () => {
    expect(withType(draft(), "true_false", TF).options).toEqual([
      { text: "صح", isCorrect: true },
      { text: "خطأ", isCorrect: false },
    ]);
  });

  it("leaving true or false gives four empty choices again", () => {
    const tf = withType(draft(), "true_false", TF);
    expect(withType(tf, "multiple", TF).options).toEqual([
      { text: "", isCorrect: true },
      { text: "", isCorrect: false },
      { text: "", isCorrect: false },
      { text: "", isCorrect: false },
    ]);
  });

  it("several correct → one correct keeps the choices and only the first tick", () => {
    const many = draft({ type: "multiple", options: [{ text: "a", isCorrect: false }, { text: "b", isCorrect: true }, { text: "c", isCorrect: true }] });
    expect(withType(many, "single", TF).options.map((o) => o.isCorrect)).toEqual([false, true, false]);
  });
});

describe("questionBody (what POST and PATCH send)", () => {
  it("trims, drops empty choices, makes marks a number and an empty explanation null", () => {
    expect(questionBody(draft({ text: "  Q?  ", marks: "2.5", explanation: "  " }))).toEqual({
      type: "single",
      text: "Q?",
      options: [
        { text: "Tesla", isCorrect: true },
        { text: "Weber", isCorrect: false },
      ],
      marks: 2.5,
      difficulty: "medium",
      explanation: null,
    });
  });
});

describe("questionErrors (the API's rules, checked first)", () => {
  it("is empty for a good question of each type", () => {
    expect(questionErrors(draft()).size).toBe(0);
    expect(questionErrors(withType(draft(), "true_false", TF)).size).toBe(0);
    expect(questionErrors(draft({ type: "multiple", options: [{ text: "a", isCorrect: true }, { text: "b", isCorrect: true }] })).size).toBe(0);
  });

  it("names the question text, too few choices, the wrong number of ticks and bad marks", () => {
    expect([...questionErrors(draft({ text: " " }))]).toEqual(["text"]);
    expect([...questionErrors(draft({ options: [{ text: "Tesla", isCorrect: true }, { text: " ", isCorrect: false }] }))]).toEqual(["options"]);
    expect([...questionErrors(draft({ options: [{ text: "a", isCorrect: true }, { text: "b", isCorrect: true }] }))]).toEqual(["correct"]);
    expect([...questionErrors(draft({ type: "multiple", options: [{ text: "a", isCorrect: false }, { text: "b", isCorrect: false }] }))]).toEqual(["correct"]);
    for (const marks of ["0", "-1", "abc", "1.234", "1001", ""]) expect([...questionErrors(draft({ marks }))], marks).toEqual(["marks"]);
  });

  it("a tick on an empty choice does not count", () => {
    expect([...questionErrors(draft({ options: [{ text: "a", isCorrect: false }, { text: "b", isCorrect: false }, { text: "", isCorrect: true }] }))]).toEqual(["correct"]);
  });
});

describe("draftOf and refusalField", () => {
  it("opens a stored question in the editor (marks as text, no explanation as empty)", () => {
    const q: Question = {
      id: "q1",
      type: "multiple",
      text: "Which raise the flux?",
      marks: "2",
      difficulty: "hard",
      explanation: null,
      options: [
        { id: "o1", text: "More current", isCorrect: true },
        { id: "o2", text: "A bigger radius", isCorrect: false },
      ],
    };
    expect(draftOf(q)).toEqual({
      type: "multiple",
      text: "Which raise the flux?",
      marks: "2",
      difficulty: "hard",
      explanation: "",
      options: [
        { text: "More current", isCorrect: true },
        { text: "A bigger radius", isCorrect: false },
      ],
    });
  });

  it("maps the API's reasons to the field they belong to", () => {
    expect(refusalField(new ApiError(400, { reason: "INVALID_OPTION_COUNT" }))).toBe("options");
    expect(refusalField(new ApiError(400, { reason: "INVALID_CORRECT_OPTION_COUNT" }))).toBe("correct");
    expect(refusalField(new ApiError(500, null))).toBeNull();
  });
});
