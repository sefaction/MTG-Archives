export const leagueMonthName = (month: number) =>
  new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2027, month - 1, 15)));
