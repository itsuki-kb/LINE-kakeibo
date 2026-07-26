import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { verifyLineSignature } from "../src/line-client.mjs";

test("LINE Webhook署名を検証する", () => {
  const body = Buffer.from('{"events":[]}');
  const secret = "test-secret";
  const signature = createHmac("sha256", secret).update(body).digest("base64");

  assert.equal(verifyLineSignature(body, signature, secret), true);
  assert.equal(verifyLineSignature(body, "invalid", secret), false);
  assert.equal(verifyLineSignature(body, undefined, secret), false);
});
