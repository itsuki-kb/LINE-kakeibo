function required(env, key) {
  const value = env[key]?.trim();
  if (!value) throw new Error(`${key} is required`);
  return value;
}

function parseJson(value, key) {
  try {
    return JSON.parse(value);
  } catch {
    throw new Error(`${key} must contain valid JSON`);
  }
}

export function loadConfig(env = process.env) {
  const users = parseJson(required(env, "USERS_JSON"), "USERS_JSON");
  if (!Array.isArray(users) || users.length !== 2) {
    throw new Error("USERS_JSON must contain exactly two users");
  }
  for (const user of users) {
    if (!user?.id || !user?.name) {
      throw new Error("Each USERS_JSON entry requires id and name");
    }
  }
  if (new Set(users.map(user => user.id)).size !== 2) {
    throw new Error("USERS_JSON user ids must be unique");
  }
  if (new Set(users.map(user => user.name)).size !== 2) {
    throw new Error("USERS_JSON user names must be unique");
  }

  const serviceAccount = parseJson(
    required(env, "GOOGLE_SERVICE_ACCOUNT_JSON"),
    "GOOGLE_SERVICE_ACCOUNT_JSON"
  );
  if (!serviceAccount.client_email || !serviceAccount.private_key) {
    throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON requires client_email and private_key");
  }

  return {
    port: Number(env.PORT || 8080),
    lineChannelSecret: required(env, "LINE_CHANNEL_SECRET"),
    lineChannelAccessToken: required(env, "LINE_CHANNEL_ACCESS_TOKEN"),
    spreadsheetId: required(env, "SPREADSHEET_ID"),
    serviceAccount,
    users,
    cronSecret: required(env, "CRON_SECRET"),
    timeZone: env.TIME_ZONE || "Asia/Tokyo",
    sheetName: env.SHEET_NAME || "transactions"
  };
}
