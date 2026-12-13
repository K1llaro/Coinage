"use strict";

const fs = require("node:fs");
const http = require("node:http");
const https = require("node:https");

const port = Number(process.env.CENTURO_RELAY_PORT || 3443);
const appPort = Number(process.env.CENTURO_APP_PORT || 3210);
const pfxPath = process.env.CENTURO_TLS_PFX;
const passphrase = process.env.CENTURO_TLS_PFX_PASSWORD;

if (!pfxPath || !fs.existsSync(pfxPath)) {
  console.error("[relay] TLS certificate is missing:", pfxPath || "(not set)");
  process.exit(1);
}

const server = https.createServer(
  {
    pfx: fs.readFileSync(pfxPath),
    passphrase,
    minVersion: "TLSv1.2",
  },
  (request, response) => {
    const path = (request.url || "").split("?")[0];

    if (request.method === "GET" && path === "/health") {
      response.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
      response.end("ok");
      return;
    }

    if (request.method !== "GET" || path !== "/api/bank/callback") {
      response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      response.end("Not found");
      return;
    }

    const headers = { ...request.headers, host: `127.0.0.1:${appPort}` };
    delete headers["x-forwarded-for"];
    delete headers["x-forwarded-host"];
    delete headers["x-forwarded-proto"];

    const upstream = http.request(
      {
        host: "127.0.0.1",
        port: appPort,
        method: "GET",
        path: request.url,
        headers,
      },
      (upstreamResponse) => {
        response.writeHead(
          upstreamResponse.statusCode || 502,
          upstreamResponse.headers,
        );
        upstreamResponse.pipe(response);
      },
    );

    upstream.on("error", (error) => {
      console.error("[relay] Centuro is not running:", error.message);
      if (!response.headersSent) {
        response.writeHead(502, {
          "content-type": "text/plain; charset=utf-8",
        });
      }
      response.end("Centuro is not running.");
    });

    upstream.end();
  },
);

server.on("error", (error) => {
  console.error("[relay] HTTPS server error:", error.message);
  process.exitCode = 1;
});

server.listen(port, "127.0.0.1", () => {
  console.log(`[relay] HTTPS callback listening on https://localhost:${port}`);
});

function shutdown() {
  server.close(() => process.exit(0));
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
