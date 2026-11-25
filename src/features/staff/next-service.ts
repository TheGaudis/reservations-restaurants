import type { Service } from "@/features/services/services-query";

/**
 * The service `/staff` opens on: the first one not cancelled, both restaurants mixed. `services` come in date
 * order from today on, so today's service stays the next one until the day is over.
 */
export function nextService(services: readonly Service[]): Service | undefined {
  return services.find((service) => service.status === "open");
}
