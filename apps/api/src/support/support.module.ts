import { Module } from "@nestjs/common";
import { ThrottlerModule } from "@nestjs/throttler";
import { TenancyModule } from "../tenancy/tenancy.module.js";
import type { Request } from "express";
import { DeviceRequestsController } from "./device-requests.controller.js";
import { SignOutRequestsController } from "./signout-requests.controller.js";
import { SupportRequestsController } from "./support-requests.controller.js";
import { SupportRequestsService } from "./support-requests.service.js";

// In-memory counters (single API process; no Redis, ADR-003). Limits are set per route with @Throttle.
const byEmail = (req: Record<string, unknown>) => {
  const email = (req as unknown as Request).body?.email;
  return typeof email === "string"
    ? email.trim().toLowerCase()
    : String((req as unknown as Request).ip);
};

// Access-code routes (step 10.3 + 11.8): one code may be tried 5 times per 15 min from anywhere.
// Requests without a code fall back to IP (never randomUUID, which would grow memory unboundedly).
const byCode = (req: Record<string, unknown>) => {
  const code = (req as unknown as Request).body?.code;
  return typeof code === "string" && code.trim().length > 0
    ? code.toUpperCase().replace(/[^0-9A-Z]/g, "")
    : `ip:${String((req as unknown as Request).ip ?? "unknown")}`;
};

const byResendTarget = (req: Record<string, unknown>) => {
  const r = req as unknown as Request;
  const userId = r.user?.id ?? String(r.ip ?? "anon");
  const target = r.params?.["membershipId"] ?? "all";
  return `${userId}:${target}`;
};

const byUserOrIp = (req: Record<string, unknown>) => {
  const r = req as unknown as Request;
  return r.user?.id ?? String(r.ip ?? "anon");
};

@Module({
  imports: [
    TenancyModule,
    ThrottlerModule.forRoot([
      { name: "email", ttl: 60 * 60 * 1000, limit: 3, getTracker: byEmail },
      { name: "ip", ttl: 60 * 60 * 1000, limit: 10 },
      { name: "code", ttl: 15 * 60 * 1000, limit: 5, getTracker: byCode },
      { name: "resend", ttl: 60 * 1000, limit: 5, getTracker: byResendTarget },
      { name: "push", ttl: 60 * 1000, limit: 20, getTracker: byUserOrIp },
    ]),
  ],
  controllers: [DeviceRequestsController, SignOutRequestsController, SupportRequestsController],
  providers: [SupportRequestsService],
  exports: [SupportRequestsService],
})
export class SupportModule {}
