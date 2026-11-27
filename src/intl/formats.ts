// Named formats. No `satisfies CustomFormats`: FormatjsIntl.Formats is derived from this object.
// No name of a day or month here: those come from messages (`intl/dates.ts`).
export const formats = {
  number: { euro: { style: "currency", currency: "EUR" } },
  date: {
    // Read part by part: the hour and the minute of an instant on Paris clocks.
    parisTime: { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Europe/Paris" },
  },
} as const;
