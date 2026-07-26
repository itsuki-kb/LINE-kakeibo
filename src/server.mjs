import { createServer } from "node:http";
import { loadConfig } from "./config.mjs";
import { GoogleAccessTokenProvider } from "./google-auth.mjs";
import { SheetsStore } from "./sheets-store.mjs";
import { LineClient, verifyLineSignature } from "./line-client.mjs";
import { HouseholdBookApp } from "./app.mjs";

function readBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    request.on("data", chunk => {
      size += chunk.length;
      if (size > 1024 * 1024) {
        reject(new Error("Request body too large"));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on("end", () => resolve(Buffer.concat(chunks)));
    request.on("error", reject);
  });
}

function send(response, status, body = "") {
  response.writeHead(status, { "content-type": "text/plain; charset=utf-8" });
  response.end(body);
}

function hasAdminSecret(request, expected) {
  return request.headers.authorization === `Bearer ${expected}` ||
    request.headers["x-admin-secret"] === expected;
}

export function createAppServer({ config, app, store }) {
  return createServer(async (request, response) => {
    try {
      const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);

      if (request.method === "GET" && url.pathname === "/health") {
        send(response, 200, "ok");
        return;
      }

      if (request.method === "POST" && url.pathname === "/webhook") {
        const rawBody = await readBody(request);
        const signature = request.headers["x-line-signature"];
        if (!verifyLineSignature(rawBody, signature, config.lineChannelSecret)) {
          send(response, 401, "invalid signature");
          return;
        }
        const payload = JSON.parse(rawBody.toString("utf8"));
        await Promise.all((payload.events || []).map(event => app.handleEvent(event)));
        send(response, 200, "ok");
        return;
      }

      if (request.method === "POST" && url.pathname === "/cron/monthly") {
        if (!hasAdminSecret(request, config.cronSecret)) {
          send(response, 401, "unauthorized");
          return;
        }
        await app.sendPreviousMonthSummary();
        send(response, 200, "sent");
        return;
      }

      if (request.method === "POST" && url.pathname === "/admin/initialize") {
        if (!hasAdminSecret(request, config.cronSecret)) {
          send(response, 401, "unauthorized");
          return;
        }
        await store.ensureSheet();
        send(response, 200, "initialized");
        return;
      }

      send(response, 404, "not found");
    } catch (error) {
      console.error(error);
      if (!response.headersSent) send(response, 500, "internal error");
    }
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const config = loadConfig();
  const tokenProvider = new GoogleAccessTokenProvider(config.serviceAccount);
  const store = new SheetsStore({
    spreadsheetId: config.spreadsheetId,
    sheetName: config.sheetName,
    tokenProvider
  });
  const line = new LineClient(config.lineChannelAccessToken);
  const app = new HouseholdBookApp({
    store,
    line,
    users: config.users,
    timeZone: config.timeZone
  });
  const server = createAppServer({ config, app, store });
  server.listen(config.port, () => {
    console.log(`LINE household book listening on :${config.port}`);
  });
}
