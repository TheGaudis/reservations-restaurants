/**
 * The day `/staff` opens on: the first published one not cancelled, both restaurants mixed. `days` come in date
 * order from today on, so today's service stays the next one until the day is over.
 */
export function nextService<Day extends { status: "draft" | "open" | "cancelled" }>(
  days: readonly Day[],
): Day | undefined {
  return days.find((day) => day.status === "open");
}
