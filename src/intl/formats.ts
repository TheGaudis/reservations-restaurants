// Named formats. No `satisfies CustomFormats`: FormatjsIntl.Formats is derived from this object.
export const formats = {
  number: { euro: { style: "currency", currency: "EUR" } },
  date: {
    weekday: { weekday: "long", timeZone: "UTC" },
    month: { month: "long", timeZone: "UTC" },
    year: { year: "numeric", timeZone: "UTC" },
    dayMonth: { day: "numeric", month: "short", timeZone: "UTC" },
    shortDate: { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" },
    monthYear: { month: "long", year: "numeric", timeZone: "UTC" },
    // Read part by part: the hour and the minute of an instant on Paris clocks.
    parisTime: { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Europe/Paris" },
    printedOn: { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" },
  },
} as const;
