import { CATEGORIES } from "./constants.mjs";

function normalizeDigits(value) {
  return value
    .replace(/[０-９]/g, character =>
      String.fromCharCode(character.charCodeAt(0) - 0xfee0)
    )
    .replaceAll("，", ",");
}

export function parseAmount(value) {
  const normalized = normalizeDigits(String(value).trim())
    .replaceAll(",", "")
    .replace(/円$/, "");
  if (!/^\d+$/.test(normalized)) return null;
  const amount = Number(normalized);
  if (!Number.isSafeInteger(amount) || amount <= 0) return null;
  return amount;
}

export function parseCommand(text) {
  const normalized = normalizeDigits(String(text || "").trim());
  if (!normalized) return { kind: "invalid" };
  if (normalized === "取消") return { kind: "cancel" };

  const amountOnly = parseAmount(normalized);
  if (amountOnly !== null) {
    return { kind: "amount-only", amount: amountOnly };
  }

  const parts = normalized.split(/\s+/);
  const category = parts[0];
  const amount = parseAmount(parts[1] || "");

  if (category === "精算" && amount !== null) {
    return {
      kind: "settlement",
      amount,
      memo: parts.slice(2).join(" ")
    };
  }

  if (CATEGORIES.includes(category) && amount !== null) {
    return {
      kind: "expense",
      category,
      amount,
      memo: parts.slice(2).join(" ")
    };
  }

  return { kind: "invalid" };
}
