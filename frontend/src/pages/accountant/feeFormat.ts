export const money = (amount: number | string) =>
  Number(amount).toLocaleString("en-IN", { style: "currency", currency: "INR" });

export function todayISO(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(date);
}
