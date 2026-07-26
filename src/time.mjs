export function formatTimestamp(date = new Date(), timeZone = "Asia/Tokyo") {
  const parts = new Intl.DateTimeFormat("ja-JP", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).formatToParts(date);
  const value = type => parts.find(part => part.type === type)?.value;
  return `${value("year")}-${value("month")}-${value("day")} ${value("hour")}:${value("minute")}:${value("second")}`;
}

export function previousMonth(date = new Date(), timeZone = "Asia/Tokyo") {
  const current = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit"
  }).format(date);
  const [year, month] = current.split("-").map(Number);
  const target = new Date(Date.UTC(year, month - 2, 1));
  return {
    year: target.getUTCFullYear(),
    month: target.getUTCMonth() + 1,
    key: `${target.getUTCFullYear()}-${String(target.getUTCMonth() + 1).padStart(2, "0")}`
  };
}
