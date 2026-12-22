// Weekdays only: alignment uses provider dates, so a feed missing the latest day on 2026-12-04 ends 2026-12-02.
export const syntheticSessionDates = [];
for (let t = Date.UTC(2023, 11, 1); t <= Date.UTC(2026, 11, 2); t += 86_400_000) {
  const day = new Date(t).getUTCDay();
  if (day >= 1 && day <= 5) syntheticSessionDates.push(new Date(t).toISOString().slice(0, 10));
}
