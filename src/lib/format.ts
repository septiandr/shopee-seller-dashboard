export function formatIDR(num: number | null | undefined): string {
  const val = Math.round(Number(num) || 0);
  const formatted = Math.abs(val).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return (val < 0 ? "-Rp " : "Rp ") + formatted;
}

export function formatShortIDR(num: number): string {
  if (Math.abs(num) >= 1_000_000) return "Rp " + (num / 1_000_000).toFixed(1) + "jt";
  if (Math.abs(num) >= 1_000) return "Rp " + (num / 1_000).toFixed(0) + "rb";
  return "Rp " + num;
}

export function formatOrderDateTime(dtStr: string | null | undefined): { date: string; time: string } {
  if (!dtStr) return { date: "-", time: "-" };
  const parts = String(dtStr).trim().split(" ");
  const datePart = parts[0] || "-";
  const timePart = parts[1] ? parts[1].slice(0, 5) + " WIB" : "-";
  return { date: datePart, time: timePart };
}
