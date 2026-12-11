import { EventEmitter } from "node:events";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  MAX_SSE_STREAMS_PER_USER,
  MAX_SSE_TOTAL_CONNECTIONS,
  MAX_SSE_WRITABLE_BYTES,
  SSE_SESSION_SWEEP_CHUNK_SIZE,
  SseService,
} from "./sse.service.js";
import type { Response } from "express";

class MockResponse extends EventEmitter {
  writableEnded = false;
  destroyed = false;
  writableLength = 0;
  written: string[] = [];

  write(chunk: string): boolean {
    if (this.writableEnded || this.destroyed) return false;
    this.written.push(chunk);
    return true;
  }

  destroy(): void {
    this.destroyed = true;
    this.writableEnded = true;
    this.emit("close");
  }

  end(): void {
    this.writableEnded = true;
    this.emit("finish");
    this.emit("close");
  }
}

describe("SseService (unit)", () => {
  let service: SseService;

  beforeEach(() => {
    service = new SseService();
  });

  afterEach(() => {
    service.onModuleDestroy();
  });

  describe("concurrency cap", () => {
    it("caps active streams at 5 per user and closes the oldest connection", () => {
      const userId = "u1";
      const tenantId = "t1";
      const responses: MockResponse[] = [];

      for (let i = 0; i < MAX_SSE_STREAMS_PER_USER; i++) {
        const res = new MockResponse();
        responses.push(res);
        service.registerConnection({
          id: `conn-${i}`,
          userId,
          tenantId,
          res: res as unknown as Response,
          connectedAt: new Date(Date.now() + i * 1000),
        });
      }

      expect(service.getConnectionCount(userId)).toBe(5);
      expect(responses[0]?.writableEnded).toBe(false);

      // Register the 6th connection
      const sixthRes = new MockResponse();
      service.registerConnection({
        id: "conn-5",
        userId,
        tenantId,
        res: sixthRes as unknown as Response,
        connectedAt: new Date(),
      });

      // Oldest connection (responses[0]) must be terminated
      expect(responses[0]?.writableEnded).toBe(true);
      expect(responses[0]?.written.some((w) => w.includes("LIMIT_EXCEEDED"))).toBe(true);

      // Total count remains 5
      expect(service.getConnectionCount(userId)).toBe(5);
      expect(sixthRes.writableEnded).toBe(false);
    });
  });

  describe("socket cleanup", () => {
    it("deregisters socket from in-memory map when closed", () => {
      const userId = "u2";
      const tenantId = "t1";
      const res1 = new MockResponse();
      const res2 = new MockResponse();

      service.registerConnection({
        id: "c1",
        userId,
        tenantId,
        res: res1 as unknown as Response,
        connectedAt: new Date(),
      });

      service.registerConnection({
        id: "c2",
        userId,
        tenantId,
        res: res2 as unknown as Response,
        connectedAt: new Date(),
      });

      expect(service.getConnectionCount(userId)).toBe(2);

      // Close first connection
      res1.end();
      expect(service.getConnectionCount(userId)).toBe(1);

      // Close second connection
      res2.end();
      expect(service.getConnectionCount(userId)).toBe(0);
      expect(service.getTotalConnectionCount()).toBe(0);
    });
  });

  describe("events & control events", () => {
    it("emits events and control events to active user streams", () => {
      const userId = "u3";
      const resA = new MockResponse();
      const resB = new MockResponse();

      service.registerConnection({
        id: "c-a",
        userId,
        tenantId: "t-alpha",
        res: resA as unknown as Response,
        connectedAt: new Date(),
      });

      service.registerConnection({
        id: "c-b",
        userId,
        tenantId: "t-beta",
        res: resB as unknown as Response,
        connectedAt: new Date(),
      });

      // Control event (tenant-agnostic)
      service.emitControlEvent(userId, "device_revoked", { deviceId: "dev-99" });

      expect(resA.written.some((w) => w.includes("event: device_revoked") && w.includes("dev-99"))).toBe(
        true,
      );
      expect(resB.written.some((w) => w.includes("event: device_revoked") && w.includes("dev-99"))).toBe(
        true,
      );

      // Tenant-specific notification
      service.emitToUser(
        userId,
        {
          event: "notification.created",
          data: { id: "notif-1", title: "New Announcement" },
        },
        "t-alpha",
      );

      expect(resA.written.some((w) => w.includes("New Announcement"))).toBe(true);
      expect(resB.written.some((w) => w.includes("New Announcement"))).toBe(false);
    });
  });

  describe("ending access (step 9.11)", () => {
    function register(id: string, userId: string, extra: Partial<{ deviceId: string; tenantId: string; sessionId: string }> = {}) {
      const res = new MockResponse();
      service.registerConnection({
        id,
        userId,
        tenantId: extra.tenantId ?? "t1",
        deviceId: extra.deviceId ?? null,
        sessionId: extra.sessionId ?? null,
        res: res as unknown as Response,
        connectedAt: new Date(),
      });
      return res;
    }

    it("closeStreams ends only the matching device's streams, with a final event", () => {
      const revoked = register("c1", "u5", { deviceId: "dev-1" });
      const other = register("c2", "u5", { deviceId: "dev-2" });

      const closed = service.closeStreams(
        "u5",
        { event: "device_revoked", data: { deviceId: "dev-1" } },
        { deviceId: "dev-1" },
      );

      expect(closed).toBe(1);
      expect(revoked.writableEnded).toBe(true);
      expect(revoked.written.some((w) => w.includes("event: device_revoked"))).toBe(true);
      expect(other.writableEnded).toBe(false);
      expect(service.getConnectionCount("u5")).toBe(1);
    });

    it("closeStreams with no filter ends every stream of the user", () => {
      const a = register("c1", "u6", { tenantId: "t1" });
      const b = register("c2", "u6", { tenantId: "t2" });

      expect(service.closeStreams("u6", { event: "session_terminated", data: {} })).toBe(2);
      expect(a.writableEnded && b.writableEnded).toBe(true);
      expect(service.getConnectionCount("u6")).toBe(0);
    });

    it("keeps a live stream whose write buffer is full (backpressure is not a disconnect)", () => {
      const res = register("c1", "u7");
      res.write = (chunk: string) => {
        res.written.push(chunk);
        return false; // Node returns false when the buffer is full, the socket is still open
      };

      service.emitToUser("u7", { event: "notification.created", data: { id: "n1" } });
      service.emitToUser("u7", { event: "notification.created", data: { id: "n2" } });

      expect(service.getConnectionCount("u7")).toBe(1);
      expect(res.written.filter((w) => w.includes("notification.created"))).toHaveLength(2);
    });

    it("sweepEndedSessions closes streams whose session is gone or expired", async () => {
      const db = {
        session: {
          findMany: async () => [{ id: "s-live" }],
        },
      };
      service = new SseService(db as never);
      const live = register("c1", "u8", { sessionId: "s-live" });
      const ended = register("c2", "u8", { sessionId: "s-ended" });

      expect(await service.sweepEndedSessions()).toBe(1);
      expect(ended.writableEnded).toBe(true);
      expect(ended.written.some((w) => w.includes("event: session_terminated"))).toBe(true);
      expect(live.writableEnded).toBe(false);
    });

    it("drops a slow consumer whose writableLength exceeds MAX_SSE_WRITABLE_BYTES (Step 11.5)", () => {
      const slow = register("c-slow", "u-slow");
      slow.writableLength = MAX_SSE_WRITABLE_BYTES + 1;

      const delivered = service.emitToUser("u-slow", {
        event: "notification.created",
        data: { id: "n1" },
      });

      expect(delivered).toBe(0);
      expect(slow.destroyed).toBe(true);
      expect(service.getConnectionCount("u-slow")).toBe(0);
    });

    it("enforces MAX_SSE_TOTAL_CONNECTIONS across users while allowing per-user eviction (Step 11.5)", () => {
      for (let i = 0; i < MAX_SSE_TOTAL_CONNECTIONS; i++) {
        const u = `user-${Math.floor(i / MAX_SSE_STREAMS_PER_USER)}`;
        expect(
          service.registerConnection({
            id: `c-${i}`,
            userId: u,
            tenantId: "t1",
            res: new MockResponse() as unknown as Response,
            connectedAt: new Date(),
          }),
        ).toBe(true);
      }
      expect(service.getTotalConnectionCount()).toBe(MAX_SSE_TOTAL_CONNECTIONS);
      expect(service.canAcceptConnection("brand-new-user")).toBe(false);
      expect(
        service.registerConnection({
          id: "rejected",
          userId: "brand-new-user",
          tenantId: "t1",
          res: new MockResponse() as unknown as Response,
          connectedAt: new Date(),
        }),
      ).toBe(false);
      // A user already at the per-user cap replaces their own oldest stream without growing total.
      expect(service.canAcceptConnection("user-0")).toBe(true);
    });

    it("skips overlapping sweeps and chunks session id queries (Step 11.5)", async () => {
      let releaseFirst!: () => void;
      const firstGate = new Promise<void>((r) => {
        releaseFirst = r;
      });
      const calls: number[] = [];
      const db = {
        session: {
          findMany: vi.fn().mockImplementation(async (args: { where: { id: { in: string[] } } }) => {
            calls.push(args.where.id.in.length);
            if (calls.length === 1) await firstGate;
            return args.where.id.in.map((id) => ({ id }));
          }),
        },
      };
      service = new SseService(db as never);
      for (let i = 0; i < SSE_SESSION_SWEEP_CHUNK_SIZE + 10; i++) {
        register(`c-${i}`, `u-${i}`, { sessionId: `sess-${i}` });
      }

      const first = service.sweepEndedSessions();
      // Second sweep while first is in-flight must bail out immediately.
      expect(await service.sweepEndedSessions()).toBe(0);
      releaseFirst();
      expect(await first).toBe(0);
      expect(calls).toEqual([SSE_SESSION_SWEEP_CHUNK_SIZE, 10]);
    });
  });
});
