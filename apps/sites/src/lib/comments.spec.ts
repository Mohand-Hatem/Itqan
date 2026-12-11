import type { CommentItemDto } from "@itqan/shared";
import { describe, expect, it } from "vitest";
import { groupComments } from "./comments";

function makeComment(overrides: Partial<CommentItemDto> & { id: string }): CommentItemDto {
  return {
    tenantId: "00000000-0000-0000-0000-000000000001",
    contentItemId: "00000000-0000-0000-0000-000000000002",
    authorMembershipId: "00000000-0000-0000-0000-000000000003",
    parentId: null,
    body: "Sample comment",
    hiddenAt: null,
    createdAt: new Date("2026-06-01T10:00:00.000Z"),
    updatedAt: new Date("2026-06-01T10:00:00.000Z"),
    author: {
      membershipId: "00000000-0000-0000-0000-000000000003",
      userId: "00000000-0000-0000-0000-000000000004",
      name: "Student A",
      role: "student",
    },
    ...overrides,
  };
}

describe("groupComments", () => {
  it("groups replies under their root question sorted chronologically", () => {
    const items: CommentItemDto[] = [
      makeComment({ id: "q2", createdAt: new Date("2026-06-01T12:00:00Z") }),
      makeComment({ id: "q1", createdAt: new Date("2026-06-01T10:00:00Z") }),
      makeComment({
        id: "r2",
        parentId: "q1",
        createdAt: new Date("2026-06-01T11:30:00Z"),
      }),
      makeComment({
        id: "r1",
        parentId: "q1",
        createdAt: new Date("2026-06-01T10:30:00Z"),
      }),
    ];

    const threads = groupComments(items);
    expect(threads.map((t) => t.root.id)).toEqual(["q2", "q1"]);
    expect(threads[0]?.replies).toEqual([]);
    expect(threads[1]?.replies.map((r) => r.id)).toEqual(["r1", "r2"]);
  });
});
