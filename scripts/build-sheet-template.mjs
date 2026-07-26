import fs from "node:fs/promises";
import path from "node:path";
import { SpreadsheetFile, Workbook } from "@oai/artifact-tool";

const outputDir = path.resolve("outputs/line-household-book");
await fs.mkdir(outputDir, { recursive: true });

const workbook = Workbook.create();
const transactions = workbook.worksheets.add("transactions");
const summary = workbook.worksheets.add("月次集計");
const settings = workbook.worksheets.add("設定");

const headers = [
  "記録ID",
  "日時",
  "入力者",
  "種別",
  "カテゴリ",
  "金額",
  "メモ",
  "精算先",
  "状態",
  "取消日時"
];

transactions.getRange("A1:J1").values = [headers];
transactions.getRange("A1:J1").format = {
  fill: "#E5E7EB",
  font: { bold: true, color: "#111827" },
  borders: { preset: "outside", style: "thin", color: "#D1D5DB" }
};
transactions.getRange("A1:J1").format.rowHeight = 26;
transactions.getRange("A1:J1").format.font = { name: "Arial", size: 10, bold: true };
transactions.getRange("A1").format.columnWidth = 24;
transactions.getRange("B1").format.columnWidth = 20;
transactions.getRange("C1:E1").format.columnWidth = 13;
transactions.getRange("F1").format.columnWidth = 12;
transactions.getRange("G1").format.columnWidth = 24;
transactions.getRange("H1:J1").format.columnWidth = 14;
transactions.freezePanes.freezeRows(1);

summary.showGridLines = false;
summary.getRange("A1:E1").merge();
summary.getRange("A1").values = [["共有家計 月次集計"]];
summary.getRange("A1:E1").format = {
  font: { bold: true, size: 16, color: "#111827" }
};
summary.getRange("A2").values = [["対象月"]];
summary.getRange("B2").formulas = [['=TEXT(TODAY(),"yyyy-mm")']];
summary.getRange("A2:B2").format = {
  fill: "#F3F4F6",
  borders: { preset: "outside", style: "thin", color: "#D1D5DB" }
};
summary.getRange("B2").format.font = { bold: true };

summary.getRange("A4:B4").values = [["共有支出合計", null]];
summary.getRange("B4").formulas = [[
  '=SUMIFS(\'transactions\'!$F$2:$F$1001,\'transactions\'!$D$2:$D$1001,"支出",\'transactions\'!$I$2:$I$1001,"有効",\'transactions\'!$B$2:$B$1001,">="&$B$2&"-01",\'transactions\'!$B$2:$B$1001,"<"&TEXT(EDATE(DATEVALUE($B$2&"-01"),1),"yyyy-mm-dd"))'
]];
summary.getRange("A4:B4").format = {
  fill: "#F3F4F6",
  borders: { preset: "outside", style: "thin", color: "#D1D5DB" }
};
summary.getRange("A4").format.font = { bold: true };
summary.getRange("B4").format = {
  font: { bold: true, size: 14 },
  numberFormat: "#,##0"
};

summary.getRange("A7:B7").values = [["カテゴリ", "金額"]];
summary.getRange("A8:A15").values = [
  ["食費"],
  ["日用品"],
  ["住居"],
  ["水道光熱"],
  ["交通"],
  ["医療"],
  ["娯楽"],
  ["その他"]
];
for (let row = 8; row <= 15; row += 1) {
  summary.getRange(`B${row}`).formulas = [[
    `=SUMIFS('transactions'!$F$2:$F$1001,'transactions'!$D$2:$D$1001,"支出",'transactions'!$E$2:$E$1001,A${row},'transactions'!$I$2:$I$1001,"有効",'transactions'!$B$2:$B$1001,">="&$B$2&"-01",'transactions'!$B$2:$B$1001,"<"&TEXT(EDATE(DATEVALUE($B$2&"-01"),1),"yyyy-mm-dd"))`
  ]];
}

summary.getRange("D3:E3").values = [["実際に支払った額", "金額"]];
summary.getRange("D4:D5").values = [["夫"], ["妻"]];
for (let row = 4; row <= 5; row += 1) {
  summary.getRange(`E${row}`).formulas = [[
    `=SUMIFS('transactions'!$F$2:$F$1001,'transactions'!$D$2:$D$1001,"支出",'transactions'!$C$2:$C$1001,D${row},'transactions'!$I$2:$I$1001,"有効",'transactions'!$B$2:$B$1001,">="&$B$2&"-01",'transactions'!$B$2:$B$1001,"<"&TEXT(EDATE(DATEVALUE($B$2&"-01"),1),"yyyy-mm-dd"))`
  ]];
}

summary.getRange("D7:E7").values = [["負担調整（送金）", "金額"]];
summary.getRange("D8:D9").values = [["夫"], ["妻"]];
for (let row = 8; row <= 9; row += 1) {
  summary.getRange(`E${row}`).formulas = [[
    `=SUMIFS('transactions'!$F$2:$F$1001,'transactions'!$D$2:$D$1001,"精算",'transactions'!$C$2:$C$1001,D${row},'transactions'!$I$2:$I$1001,"有効",'transactions'!$B$2:$B$1001,">="&$B$2&"-01",'transactions'!$B$2:$B$1001,"<"&TEXT(EDATE(DATEVALUE($B$2&"-01"),1),"yyyy-mm-dd"))`
  ]];
}

summary.getRange("D11:E11").values = [["調整後の実質負担", "金額"]];
summary.getRange("D12:D13").values = [["夫"], ["妻"]];
summary.getRange("E12").formulas = [["=E4+E8-E9"]];
summary.getRange("E13").formulas = [["=E5+E9-E8"]];
summary.getRange("D15").values = [["実質負担の差"]];
summary.getRange("E15").formulas = [["=ABS(E12-E13)"]];

for (const headerRange of ["A7:B7", "D3:E3", "D7:E7", "D11:E11"]) {
  summary.getRange(headerRange).format = {
    fill: "#E5E7EB",
    font: { bold: true, color: "#111827" },
    borders: { preset: "outside", style: "thin", color: "#D1D5DB" }
  };
}
summary.getRange("A8:B15").format.borders = {
  preset: "inside",
  style: "thin",
  color: "#E5E7EB"
};
summary.getRange("D4:E5").format.borders = {
  preset: "inside",
  style: "thin",
  color: "#E5E7EB"
};
summary.getRange("D8:E9").format.borders = {
  preset: "inside",
  style: "thin",
  color: "#E5E7EB"
};
summary.getRange("D12:E13").format.borders = {
  preset: "inside",
  style: "thin",
  color: "#E5E7EB"
};
summary.getRange("D15:E15").format = {
  fill: "#F3F4F6",
  font: { bold: true },
  borders: { preset: "outside", style: "thin", color: "#D1D5DB" }
};
summary.getRange("B4:B15").format.numberFormat = "#,##0";
summary.getRange("E4:E15").format.numberFormat = "#,##0";
summary.getRange("A1:E15").format.font = { name: "Arial", size: 10 };
summary.getRange("A1:A15").format.columnWidth = 18;
summary.getRange("B1:B15").format.columnWidth = 16;
summary.getRange("C1:C15").format.columnWidth = 4;
summary.getRange("D1:D15").format.columnWidth = 22;
summary.getRange("E1:E15").format.columnWidth = 16;
summary.freezePanes.freezeRows(2);

settings.showGridLines = false;
settings.getRange("A1:B1").values = [["設定項目", "値"]];
settings.getRange("A1:B1").format = {
  fill: "#E5E7EB",
  font: { bold: true, color: "#111827" },
  borders: { preset: "outside", style: "thin", color: "#D1D5DB" }
};
settings.getRange("A2:B5").values = [
  ["タイムゾーン", "Asia/Tokyo"],
  ["月次通知", "毎月1日 08:00"],
  ["定額精算日（将来機能）", "毎月25日"],
  ["備考", "このタブの設定は試作品では参照されません"]
];
settings.getRange("A7:B7").values = [["カテゴリ", "有効"]];
settings.getRange("A8:B15").values = [
  ["食費", true],
  ["日用品", true],
  ["住居", true],
  ["水道光熱", true],
  ["交通", true],
  ["医療", true],
  ["娯楽", true],
  ["その他", true]
];
settings.getRange("A7:B7").format = {
  fill: "#E5E7EB",
  font: { bold: true, color: "#111827" },
  borders: { preset: "outside", style: "thin", color: "#D1D5DB" }
};
settings.getRange("A1:B15").format.font = { name: "Arial", size: 10 };
settings.getRange("A1:A15").format.columnWidth = 28;
settings.getRange("B1:B15").format.columnWidth = 42;
settings.getRange("B5").format.wrapText = true;
settings.freezePanes.freezeRows(1);

const checks = [
  await workbook.inspect({
    kind: "table",
    range: "月次集計!A1:E15",
    include: "values,formulas",
    tableMaxRows: 20,
    tableMaxCols: 8
  }),
  await workbook.inspect({
    kind: "match",
    searchTerm: "#REF!|#DIV/0!|#VALUE!|#NAME\\?|#N/A",
    options: { useRegex: true, maxResults: 100 },
    summary: "final formula error scan"
  })
];
for (const check of checks) console.log(check.ndjson);

for (const sheetName of ["transactions", "月次集計", "設定"]) {
  const preview = await workbook.render({
    sheetName,
    autoCrop: "all",
    scale: 1.5,
    format: "png"
  });
  await fs.writeFile(
    path.join(outputDir, `${sheetName}.png`),
    new Uint8Array(await preview.arrayBuffer())
  );
}

const output = await SpreadsheetFile.exportXlsx(workbook);
await output.save(path.join(outputDir, "line-household-book.xlsx"));
