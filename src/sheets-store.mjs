import { ACTIVE, CANCELLED, SHEET_HEADERS } from "./constants.mjs";

function columnName(index) {
  let result = "";
  let current = index + 1;
  while (current > 0) {
    const remainder = (current - 1) % 26;
    result = String.fromCharCode(65 + remainder) + result;
    current = Math.floor((current - 1) / 26);
  }
  return result;
}

function parseRow(values, rowNumber) {
  return {
    rowNumber,
    id: values[0] || "",
    timestamp: values[1] || "",
    inputter: values[2] || "",
    type: values[3] || "",
    category: values[4] || "",
    amount: Number(values[5] || 0),
    memo: values[6] || "",
    settlementTo: values[7] || "",
    status: values[8] || "",
    cancelledAt: values[9] || ""
  };
}

export class SheetsStore {
  constructor({ spreadsheetId, sheetName, tokenProvider, fetchImpl = fetch }) {
    this.spreadsheetId = spreadsheetId;
    this.sheetName = sheetName;
    this.tokenProvider = tokenProvider;
    this.fetch = fetchImpl;
  }

  async request(path, options = {}) {
    const token = await this.tokenProvider.getToken();
    const response = await this.fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${this.spreadsheetId}${path}`,
      {
        ...options,
        headers: {
          authorization: `Bearer ${token}`,
          "content-type": "application/json",
          ...options.headers
        }
      }
    );
    if (!response.ok) {
      throw new Error(`Sheets API failed: ${response.status} ${await response.text()}`);
    }
    return response.status === 204 ? null : response.json();
  }

  range(range) {
    return encodeURIComponent(`${this.sheetName}!${range}`);
  }

  async ensureSheet() {
    const metadata = await this.request("?fields=sheets.properties");
    const exists = metadata.sheets?.some(
      sheet => sheet.properties?.title === this.sheetName
    );
    if (!exists) {
      await this.request(":batchUpdate", {
        method: "POST",
        body: JSON.stringify({
          requests: [{ addSheet: { properties: { title: this.sheetName } } }]
        })
      });
    }

    const result = await this.request(`/values/${this.range("A1:J1")}`);
    const current = result.values?.[0] || [];
    if (current.join("\t") !== SHEET_HEADERS.join("\t")) {
      await this.request(
        `/values/${this.range("A1:J1")}?valueInputOption=RAW`,
        {
          method: "PUT",
          body: JSON.stringify({ values: [SHEET_HEADERS] })
        }
      );
    }
  }

  async append(record) {
    const values = [[
      record.id,
      record.timestamp,
      record.inputter,
      record.type,
      record.category || "",
      record.amount,
      record.memo || "",
      record.settlementTo || "",
      ACTIVE,
      ""
    ]];
    await this.request(
      `/values/${this.range("A:J")}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      { method: "POST", body: JSON.stringify({ values }) }
    );
  }

  async list() {
    const result = await this.request(`/values/${this.range("A2:J")}`);
    return (result.values || []).map((values, index) => parseRow(values, index + 2));
  }

  async latestActiveBy(inputter) {
    const rows = await this.list();
    return rows.reverse().find(row =>
      row.inputter === inputter && row.status === ACTIVE
    ) || null;
  }

  async cancel(recordId, inputter, cancelledAt) {
    const rows = await this.list();
    const record = rows.find(row =>
      row.id === recordId &&
      row.inputter === inputter &&
      row.status === ACTIVE
    );
    if (!record) return null;

    const statusColumn = columnName(8);
    const cancelledColumn = columnName(9);
    await this.request(
      `/values:batchUpdate`,
      {
        method: "POST",
        body: JSON.stringify({
          valueInputOption: "RAW",
          data: [
            {
              range: `${this.sheetName}!${statusColumn}${record.rowNumber}`,
              values: [[CANCELLED]]
            },
            {
              range: `${this.sheetName}!${cancelledColumn}${record.rowNumber}`,
              values: [[cancelledAt]]
            }
          ]
        })
      }
    );
    return { ...record, status: CANCELLED, cancelledAt };
  }
}
