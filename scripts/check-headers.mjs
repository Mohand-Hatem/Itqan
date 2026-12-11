#!/usr/bin/env node
// `npm run headers:check` (step 10.2a + 11.3): the local header scan. Requests pages (dashboard,
// admin, teacher site) and the API through Nginx and fails if a security header from docs/09 §2
// is missing, sent twice, or if a header leaks the server software.
//
// Usage: npm run headers:check [-- <base-url>]   (default http://localhost:8080, the local stack)

import http from "node:http";
import httpsMod from "node:https";

const base = (process.argv[2] ?? "http://localhost:8080").replace(/\/$/, "");
const https = base.startsWith("https://");

function requestOnce(urlStr, headers) {
  return new Promise((resolve, reject) => {
    const u = new URL(urlStr);
    const transport = u.protocol === "https:" ? httpsMod : http;
    const req = transport.request(
      {
        hostname: u.hostname,
        port: u.port || (u.protocol === "https:" ? 443 : 80),
        path: u.pathname + u.search,
        method: "GET",
        headers,
      },
      (res) => {
        res.resume();
        res.on("end", () => resolve({ status: res.statusCode ?? 0, rawHeaders: res.rawHeaders }));
      },
    );
    req.on("error", reject);
    req.end();
  });
}

function getHeaderValues(rawHeaders, name) {
  const lower = name.toLowerCase();
  const values = [];
  for (let i = 0; i < rawHeaders.length; i += 2) {
    if (rawHeaders[i].toLowerCase() === lower) values.push(rawHeaders[i + 1]);
  }
  return values;
}

const everywhere = {
  "x-content-type-options": (v) => v === "nosniff",
  "referrer-policy": (v) => v === "strict-origin-when-cross-origin",
  "permissions-policy": (v) => v.includes("camera=()") && v.includes("microphone=()"),
  ...(https ? { "strict-transport-security": (v) => /max-age=\d{7,}/.test(v) } : {}),
};

const pageCsp = {
  "content-security-policy": (v) =>
    v.includes("default-src 'self'") &&
    /script-src [^;]*'nonce-[A-Za-z0-9+/=]+'/.test(v) &&
    v.includes("'strict-dynamic'") &&
    v.includes("object-src 'none'") &&
    v.includes("frame-ancestors 'none'"),
  "x-frame-options": (v) => v === "DENY",
};

const apiOnly = {
  "content-security-policy": (v) =>
    v.includes("default-src 'none'") && v.includes("frame-ancestors 'none'"),
  "x-frame-options": (v) => v === "DENY",
};

const hostUrl = new URL(base);
const isLocalhost = hostUrl.hostname === "localhost" || hostUrl.hostname === "127.0.0.1";
const targets = [
  ...(isLocalhost
    ? [
        { path: "/login", host: `dashboard.localhost:${hostUrl.port || 80}`, required: { ...everywhere, ...pageCsp } },
        { path: "/login", host: `admin.localhost:${hostUrl.port || 80}`, required: { ...everywhere, ...pageCsp } },
        { path: "/", host: `demo.localhost:${hostUrl.port || 80}`, required: { ...everywhere, ...pageCsp } },
      ]
    : [{ path: "/", required: { ...everywhere, ...pageCsp } }]),
  { path: "/api/health", required: { ...everywhere, ...apiOnly } },
  { path: "/api/no-such-route", required: { ...everywhere, ...apiOnly } },
];

let failures = 0;
const fail = (msg) => {
  failures++;
  console.error(`  ✗ ${msg}`);
};

for (const { path, host, required } of targets) {
  const url = base + path;
  let res;
  try {
    // An Origin header from another site: the API must not grant it CORS access.
    res = await requestOnce(url, {
      origin: "https://evil.example",
      ...(host ? { host } : {}),
    });
  } catch (err) {
    console.error(
      `✗ ${url}: ${err.code ?? err.message}. Is the Docker stack up (docker compose up -d)?`,
    );
    process.exit(1);
  }
  console.log(`${host ? `[${host}] ` : ""}${url} → ${res.status}`);
  if (res.status >= 500) fail(`server error ${res.status}`);

  for (const [name, ok] of Object.entries(required)) {
    const values = getHeaderValues(res.rawHeaders, name);
    if (values.length === 0) fail(`${name} missing`);
    else if (values.length > 1) fail(`${name} sent twice: ${values.join(", ")}`);
    else if (!ok(values[0])) fail(`${name} has an unexpected value: ${values[0]}`);
  }

  const powered = getHeaderValues(res.rawHeaders, "x-powered-by");
  if (powered.length > 0) fail(`x-powered-by present: ${powered.join(", ")}`);
  const server = getHeaderValues(res.rawHeaders, "server")[0];
  if (server && /\d/.test(server)) fail(`server header shows a version: ${server}`);
  if (path.startsWith("/api") && getHeaderValues(res.rawHeaders, "access-control-allow-origin").length > 0) {
    fail(`CORS granted to another origin: ${getHeaderValues(res.rawHeaders, "access-control-allow-origin").join(", ")}`);
  }
}

if (failures > 0) {
  console.error(`\n${failures} header problem(s).`);
  process.exit(1);
}
console.log("\nAll security headers present.");
