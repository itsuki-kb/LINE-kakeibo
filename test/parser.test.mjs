import test from "node:test";
import assert from "node:assert/strict";
import { parseAmount, parseCommand } from "../src/parser.mjs";

test("金額表記を正規化する", () => {
  assert.equal(parseAmount("1280"), 1280);
  assert.equal(parseAmount("1,280円"), 1280);
  assert.equal(parseAmount("１２８０"), 1280);
  assert.equal(parseAmount("１，２８０円"), 1280);
  assert.equal(parseAmount("12.8"), null);
});

test("共有支出を解析する", () => {
  assert.deepEqual(parseCommand("食費 1,280 スーパー"), {
    kind: "expense",
    category: "食費",
    amount: 1280,
    memo: "スーパー"
  });
});

test("金額だけの入力を解析する", () => {
  assert.deepEqual(parseCommand("２５００円"), {
    kind: "amount-only",
    amount: 2500
  });
});

test("精算と取消を解析する", () => {
  assert.deepEqual(parseCommand("精算 60000 家賃・光熱費"), {
    kind: "settlement",
    amount: 60000,
    memo: "家賃・光熱費"
  });
  assert.deepEqual(parseCommand("取消"), { kind: "cancel" });
});

test("自然文は拒否する", () => {
  assert.deepEqual(parseCommand("スーパーで食費1280円"), { kind: "invalid" });
});
