import { createHmac, timingSafeEqual } from "node:crypto";

export function verifyLineSignature(rawBody, signature, secret) {
  if (!signature) return false;
  const expected = createHmac("sha256", secret)
    .update(rawBody)
    .digest("base64");
  const expectedBuffer = Buffer.from(expected);
  const actualBuffer = Buffer.from(signature);
  return expectedBuffer.length === actualBuffer.length &&
    timingSafeEqual(expectedBuffer, actualBuffer);
}

export class LineClient {
  constructor(accessToken, fetchImpl = fetch) {
    this.accessToken = accessToken;
    this.fetch = fetchImpl;
  }

  async request(path, body) {
    const response = await this.fetch(`https://api.line.me/v2/bot/message/${path}`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${this.accessToken}`,
        "content-type": "application/json"
      },
      body: JSON.stringify(body)
    });
    if (!response.ok) {
      throw new Error(`LINE API failed: ${response.status} ${await response.text()}`);
    }
  }

  reply(replyToken, messages) {
    return this.request("reply", { replyToken, messages });
  }

  push(to, messages) {
    return this.request("push", { to, messages });
  }
}
