// Step 11.2.3a: verifies apps/sites host resolution & public settings loader against the real API.
import { systemPrisma } from "@itqan/database";
import type { PublicSettingsResponse } from "@itqan/shared";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../../../api/src/app.module.js";
import { createHttpTestApp } from "../../../api/src/testing/http.js";
import { studentFixtures } from "../../../api/src/testing/students.js";
import { resolveTemplateId } from "@/templates/registry";
import { getFromApi } from "./api";
import { brandTokensOf } from "./branding";

const fx = studentFixtures("SiteIntPass123!");
let http: Awaited<ReturnType<typeof createHttpTestApp>>;
const prevApiUrl = process.env["API_URL"];

beforeAll(async () => {
  http = await createHttpTestApp(AppModule);
  process.env["API_URL"] = `http://127.0.0.1:${(http.app.getHttpServer().address() as AddressInfo).port}`;
});

afterAll(async () => {
  if (prevApiUrl === undefined) delete process.env["API_URL"];
  else process.env["API_URL"] = prevApiUrl;
  await http?.close();
  await fx.cleanup();
  await systemPrisma.$disconnect();
});

describe("apps/sites public settings & host resolution (step 11.2.3a)", () => {
  it("loads academy settings, branding and template by <slug>.localhost and custom domain", async () => {
    const a = await fx.tenant();
    const b = await fx.tenant();
    const customDomain = `al-awal-${a.slug}.example.com`;

    await systemPrisma.tenant.update({
      where: { id: a.id },
      data: {
        name: "الأول في الرياضيات",
        settings: {
          branding: { primaryColor: "#0D3B46", secondaryColor: "#D97706", logoAssetId: null, faviconAssetId: null },
          site: { template: "al-awal" },
        },
      },
    });
    await systemPrisma.tenantDomain.create({
      data: { tenantId: a.id, host: customDomain, isPrimary: true },
    });

    await systemPrisma.tenant.update({
      where: { id: b.id },
      data: {
        name: "Academy B",
        settings: {
          branding: { primaryColor: "#1E3A8A", secondaryColor: "#FACC15", logoAssetId: null, faviconAssetId: null },
          site: { template: "classic" },
        },
      },
    });

    const bySlug = await getFromApi("/public/settings", { host: `${a.slug}.localhost` });
    expect(bySlug.status).toBe(200);
    const siteA = bySlug.body as PublicSettingsResponse;
    expect(siteA.name).toBe("الأول في الرياضيات");
    expect(resolveTemplateId(siteA.site.template)).toBe("al-awal");
    expect(brandTokensOf(siteA.branding)["--site-primary"]).toBe("#0D3B46");
    expect(brandTokensOf(siteA.branding)["--site-on-accent"]).toBe("#1B1C1A");

    const byDomain = await getFromApi("/public/settings", { host: customDomain });
    expect(byDomain.status).toBe(200);
    expect((byDomain.body as PublicSettingsResponse).name).toBe("الأول في الرياضيات");

    const bySlugB = await getFromApi("/public/settings", { host: `${b.slug}.localhost` });
    expect(bySlugB.status).toBe(200);
    const siteB = bySlugB.body as PublicSettingsResponse;
    expect(siteB.name).toBe("Academy B");
    expect(resolveTemplateId(siteB.site.template)).toBe("classic");
    expect(brandTokensOf(siteB.branding)["--site-primary"]).toBe("#1E3A8A");
  });

  it("returns 404 for unknown slugs and unregistered domains", async () => {
    const unknownSlug = await getFromApi("/public/settings", { host: "no-such-academy-xyz.localhost" });
    expect(unknownSlug.status).toBe(404);

    const unknownDomain = await getFromApi("/public/settings", { host: "unregistered-teacher.example.com" });
    expect(unknownDomain.status).toBe(404);
  });
});
