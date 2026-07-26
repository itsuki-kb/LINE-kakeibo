import test from "node:test";
import assert from "node:assert/strict";
import { summarize } from "../src/summary.mjs";

const users = [
  { id: "U1", name: "夫" },
  { id: "U2", name: "妻" }
];

test("精算を支出合計に含めず実質負担へ反映する", () => {
  const rows = [
    {
      timestamp: "2026-07-10 08:30:00",
      inputter: "妻",
      type: "支出",
      category: "住居",
      amount: 100000,
      settlementTo: "",
      status: "有効"
    },
    {
      timestamp: "2026-07-11 08:30:00",
      inputter: "妻",
      type: "支出",
      category: "水道光熱",
      amount: 15000,
      settlementTo: "",
      status: "有効"
    },
    {
      timestamp: "2026-07-25 08:00:00",
      inputter: "夫",
      type: "精算",
      category: "",
      amount: 60000,
      settlementTo: "妻",
      status: "有効"
    },
    {
      timestamp: "2026-07-26 08:00:00",
      inputter: "夫",
      type: "支出",
      category: "食費",
      amount: 5000,
      settlementTo: "",
      status: "取消済み"
    }
  ];

  const result = summarize(rows, users, "2026-07");
  assert.equal(result.total, 115000);
  assert.equal(result.paid.夫, 0);
  assert.equal(result.paid.妻, 115000);
  assert.equal(result.burden.夫, 60000);
  assert.equal(result.burden.妻, 55000);
  assert.equal(result.difference, 5000);
});
