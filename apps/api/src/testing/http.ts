import "reflect-metadata";
import { request } from "node:http";
import type { AddressInfo } from "node:net";
import type { INestApplication, Type } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { systemPrisma } from "@itqan/database";
import type { z } from "zod";
import { configureApp, NEST_APP_OPTIONS } from "../app.setup.js";
import { nestOperations } from "../openapi/document.js";
import { operations } from "../openapi/operations.js";

// setCookie is present only when the response sets cookies, so plain toEqual checks keep working.
export type HttpResponse = { status: number; body: unknown; setCookie?: string[] };

type Contract = { method: string; pattern: RegExp; params: number; id: string; schema: z.ZodType };

/**
 * 10R.8: every documented response schema, matched by method and path. Each 2xx JSON answer in an
 * integration test is checked against it, so every HTTP test is also a contract test.
 */
function responseContracts(app: INestApplication): Contract[] {
  const doc = SwaggerModule.createDocument(app, new DocumentBuilder().build());
  return nestOperations(doc)
    .flatMap(([nestId, path, method]) => {
      const schema = operations[nestId]?.response;
      if (!schema) return [];
      const source = path.replace(/\{[^}]+\}/g, "[^/]+");
      return [{ method: method.toUpperCase(), pattern: new RegExp(`^${source}$`), params: path.split("{").length - 1, id: nestId, schema }];
    })
    .sort((a, b) => a.params - b.params); // literal segments win over parameters
}

function checkContract(contracts: Contract[], method: string, path: string, status: number, body: unknown) {
  if (status < 200 || status > 299 || body === null || typeof body !== "object") return;
  const route = path.split("?")[0]!;
  const contract = contracts.find((c) => c.method === method.toUpperCase() && c.pattern.test(route));
  if (!contract) return;
  const parsed = contract.schema.safeParse(body);
  if (!parsed.success) {
    throw new Error(
      `Response of ${method} ${route} (${contract.id}) breaks its documented schema: ` +
        JSON.stringify(parsed.error.issues.slice(0, 5)),
    );
  }
}

/** Test-only: skip the staff reroute below, to call a teacher site as staff on purpose. */
export const KEEP_HOST = { "x-test-keep-host": "1" } as const;

/**
 * Test-only (10S.9, FR-T08): since staff act only on the central dashboard, a call that sends a
 * teacher's or assistant's session to their own academy's address is sent to dashboard.localhost,
 * as the real client would. Every other call keeps its host: students, super admins (option A),
 * staff on another academy's address, and calls marked with KEEP_HOST. The site split itself is
 * proven by site-split.int.spec.ts with KEEP_HOST.
 */
async function staffDashboardHost(host: string, cookie: string | undefined): Promise<string> {
  const slug = /^([a-z0-9-]+)\.localhost(?::\d+)?$/.exec(host)?.[1];
  const raw = cookie && /better-auth\.session_token=([^;]+)/.exec(cookie)?.[1];
  if (!slug || slug === "admin" || slug === "dashboard" || !raw) return host;
  const token = decodeURIComponent(raw).split(".")[0]!;
  const session = await systemPrisma.session.findUnique({
    where: { token },
    select: { deviceId: true, tenant: { select: { slug: true } }, user: { select: { isSuperAdmin: true } } },
  });
  const staffOfThisAcademy =
    session && !session.deviceId && !session.user.isSuperAdmin && session.tenant?.slug === slug;
  return staffOfThisAcademy ? host.replace(/^[^.]+/, "dashboard") : host;
}

// Boots the real app setup (same as main.ts) on a random port for HTTP tests.
export async function createHttpTestApp(module: Type<unknown>) {
  const app: INestApplication = configureApp(await NestFactory.create(module, { ...NEST_APP_OPTIONS, logger: false }));
  await app.listen(0, "127.0.0.1");
  const port = (app.getHttpServer().address() as AddressInfo).port;
  const contracts = responseContracts(app);

  // Sends a request as if it arrived at `host` (the tenant comes from the Host header).
  async function send(
    host: string,
    method: string,
    path: string,
    body?: unknown,
    extraHeaders: Record<string, string> = {},
  ): Promise<HttpResponse> {
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const { ["x-test-keep-host"]: keepHost, ...headersToSend } = extraHeaders;
    if (!keepHost) host = await staffDashboardHost(host, headersToSend["cookie"]);
    return new Promise((resolve, reject) => {
      const req = request(
        {
          port,
          path,
          method,
          headers: {
            host,
            ...(payload ? { "content-type": "application/json" } : {}),
            ...headersToSend,
          },
        },
        (res) => {
          let data = "";
          res.on("data", (chunk) => (data += chunk));
          res.on("end", () => {
            try {
              const status = res.statusCode ?? 0;
              const parsed: unknown = data ? JSON.parse(data) : null;
              checkContract(contracts, method, path, status, parsed);
              resolve({
                status,
                body: parsed,
                ...(res.headers["set-cookie"] ? { setCookie: res.headers["set-cookie"] } : {}),
              });
            } catch (error) {
              reject(error);
            }
          });
        },
      );
      req.on("error", reject);
      req.end(payload);
    });
  }

  return {
    app,
    send,
    /** Request through a tenant's own subdomain. */
    requestAs: (tenant: { slug: string }, method: string, path: string, body?: unknown) =>
      send(`${tenant.slug}.localhost`, method, path, body),
    close: () => app.close(),
  };
}
