import { ACTIVE, CATEGORIES } from "./constants.mjs";

export function summarize(rows, users, monthKey) {
  const activeRows = rows.filter(row =>
    row.status === ACTIVE && row.timestamp.startsWith(monthKey)
  );
  const expenses = activeRows.filter(row => row.type === "支出");
  const settlements = activeRows.filter(row => row.type === "精算");

  const paid = Object.fromEntries(users.map(user => [user.name, 0]));
  const sent = Object.fromEntries(users.map(user => [user.name, 0]));
  const received = Object.fromEntries(users.map(user => [user.name, 0]));
  const categories = Object.fromEntries(CATEGORIES.map(category => [category, 0]));

  for (const row of expenses) {
    if (row.inputter in paid) paid[row.inputter] += row.amount;
    if (row.category in categories) categories[row.category] += row.amount;
  }
  for (const row of settlements) {
    if (row.inputter in sent) sent[row.inputter] += row.amount;
    if (row.settlementTo in received) received[row.settlementTo] += row.amount;
  }

  const burden = Object.fromEntries(users.map(user => [
    user.name,
    paid[user.name] + sent[user.name] - received[user.name]
  ]));

  return {
    total: expenses.reduce((sum, row) => sum + row.amount, 0),
    categories,
    paid,
    sent,
    received,
    burden,
    difference: burden[users[0].name] - burden[users[1].name]
  };
}

const yen = value => `${new Intl.NumberFormat("ja-JP").format(value)}円`;

export function formatMonthlySummary(summary, users, target) {
  const categoryLines = Object.entries(summary.categories)
    .filter(([, amount]) => amount > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([category, amount]) => `・${category}: ${yen(amount)}`);

  const [first, second] = users;
  const differenceOwner = summary.difference >= 0 ? first.name : second.name;
  const settlementLines = users
    .filter(user => summary.sent[user.name] > 0)
    .map(user => {
      const partner = users.find(candidate => candidate.name !== user.name);
      return `・${user.name} → ${partner.name}: ${yen(summary.sent[user.name])}`;
    });

  return [
    `${target.year}年${target.month}月の共有家計`,
    "",
    `共有支出: ${yen(summary.total)}`,
    ...categoryLines,
    "",
    "実際に支払った額",
    `・${first.name}: ${yen(summary.paid[first.name])}`,
    `・${second.name}: ${yen(summary.paid[second.name])}`,
    "",
    "負担調整",
    ...(settlementLines.length ? settlementLines : ["・なし"]),
    "",
    "調整後の実質負担",
    `・${first.name}: ${yen(summary.burden[first.name])}`,
    `・${second.name}: ${yen(summary.burden[second.name])}`,
    `・差: ${differenceOwner} +${yen(Math.abs(summary.difference))}`
  ].join("\n");
}
