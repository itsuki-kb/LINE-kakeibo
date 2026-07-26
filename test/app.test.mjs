import test from "node:test";
import assert from "node:assert/strict";
import { HouseholdBookApp } from "../src/app.mjs";

class MemoryStore {
  constructor() {
    this.rows = [];
  }
  async append(row) {
    this.rows.push({ ...row, status: "有効" });
  }
  async list() {
    return this.rows;
  }
  async latestActiveBy(inputter) {
    return [...this.rows].reverse().find(row =>
      row.inputter === inputter && row.status === "有効"
    ) || null;
  }
  async cancel(id, inputter, cancelledAt) {
    const row = this.rows.find(candidate =>
      candidate.id === id &&
      candidate.inputter === inputter &&
      candidate.status === "有効"
    );
    if (!row) return null;
    row.status = "取消済み";
    row.cancelledAt = cancelledAt;
    return row;
  }
}

class MemoryLine {
  constructor() {
    this.replies = [];
    this.pushes = [];
  }
  async reply(token, messages) {
    this.replies.push({ token, messages });
  }
  async push(to, messages) {
    this.pushes.push({ to, messages });
  }
}

const users = [
  { id: "U1", name: "夫" },
  { id: "U2", name: "妻" }
];

function build() {
  const store = new MemoryStore();
  const line = new MemoryLine();
  const app = new HouseholdBookApp({
    store,
    line,
    users,
    now: () => new Date("2026-07-25T12:00:00Z")
  });
  return { app, store, line };
}

test("共有支出を保存して応答する", async () => {
  const { app, store, line } = build();
  await app.handleEvent({
    type: "message",
    replyToken: "reply-1",
    source: { userId: "U1" },
    message: { type: "text", text: "食費 1280 スーパー" }
  });
  assert.equal(store.rows.length, 1);
  assert.equal(store.rows[0].inputter, "夫");
  assert.equal(store.rows[0].amount, 1280);
  assert.match(line.replies[0].messages[0].text, /記録しました/);
});

test("金額だけならカテゴリQuick Replyを返す", async () => {
  const { app, store, line } = build();
  await app.handleEvent({
    type: "message",
    replyToken: "reply-2",
    source: { userId: "U1" },
    message: { type: "text", text: "2500" }
  });
  assert.equal(store.rows.length, 0);
  assert.equal(line.replies[0].messages[0].quickReply.items.length, 8);
});

test("精算先を配偶者として保存する", async () => {
  const { app, store } = build();
  await app.handleEvent({
    type: "message",
    replyToken: "reply-3",
    source: { userId: "U1" },
    message: { type: "text", text: "精算 60000 家賃・光熱費" }
  });
  assert.equal(store.rows[0].type, "精算");
  assert.equal(store.rows[0].settlementTo, "妻");
});

test("カテゴリpostbackで共有支出を保存する", async () => {
  const { app, store, line } = build();
  await app.handleEvent({
    type: "postback",
    replyToken: "reply-category",
    source: { userId: "U1" },
    postback: { data: "action=category&category=%E9%A3%9F%E8%B2%BB&amount=2500" }
  });
  assert.equal(store.rows[0].category, "食費");
  assert.equal(store.rows[0].amount, 2500);
  assert.match(line.replies[0].messages[0].text, /記録しました/);
});

test("本人の直前記録だけを取り消す", async () => {
  const { app, store, line } = build();
  await app.handleEvent({
    type: "message",
    replyToken: "reply-record",
    source: { userId: "U1" },
    message: { type: "text", text: "日用品 1980 洗剤" }
  });
  const recordId = store.rows[0].id;

  await app.handleEvent({
    type: "postback",
    replyToken: "reply-cancel",
    source: { userId: "U1" },
    postback: { data: `action=cancel&id=${recordId}` }
  });
  assert.equal(store.rows[0].status, "取消済み");
  assert.match(line.replies.at(-1).messages[0].text, /取消済み/);
});

test("未登録ユーザーには登録用IDを返すが保存しない", async () => {
  const { app, store, line } = build();
  await app.handleEvent({
    type: "message",
    replyToken: "reply-4",
    source: { userId: "UNLISTED" },
    message: { type: "text", text: "食費 1000" }
  });
  assert.equal(store.rows.length, 0);
  assert.equal(line.replies.length, 1);
  assert.match(line.replies[0].messages[0].text, /UNLISTED/);
});
