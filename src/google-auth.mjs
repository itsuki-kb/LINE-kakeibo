import { createSign } from "node:crypto";

function base64Url(value) {
  return Buffer.from(value)
    .toString("base64")
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

export class GoogleAccessTokenProvider {
  constructor(serviceAccount, fetchImpl = fetch) {
    this.serviceAccount = serviceAccount;
    this.fetch = fetchImpl;
    this.cached = null;
  }

  async getToken() {
    const now = Math.floor(Date.now() / 1000);
    if (this.cached && this.cached.expiresAt > now + 60) {
      return this.cached.token;
    }

    const tokenUri =
      this.serviceAccount.token_uri || "https://oauth2.googleapis.com/token";
    const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
    const claims = base64Url(JSON.stringify({
      iss: this.serviceAccount.client_email,
      scope: "https://www.googleapis.com/auth/spreadsheets",
      aud: tokenUri,
      iat: now,
      exp: now + 3600
    }));
    const unsigned = `${header}.${claims}`;
    const signer = createSign("RSA-SHA256");
    signer.update(unsigned);
    signer.end();
    const signature = signer.sign(
      this.serviceAccount.private_key.replaceAll("\\n", "\n")
    );
    const assertion = `${unsigned}.${base64Url(signature)}`;

    const response = await this.fetch(tokenUri, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion
      })
    });
    if (!response.ok) {
      throw new Error(`Google OAuth failed: ${response.status} ${await response.text()}`);
    }
    const result = await response.json();
    this.cached = {
      token: result.access_token,
      expiresAt: now + Number(result.expires_in || 3600)
    };
    return this.cached.token;
  }
}
