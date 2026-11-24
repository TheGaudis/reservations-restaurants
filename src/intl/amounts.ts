// The euro format comes from `Intl` (U+00A0 before €): never write a space around an amount by hand.
import { intl } from "@/intl/intl";

/** « 12,50 € », from an amount in cents, as the backend stores every price. */
export function formatCents(cents: number): string {
  return intl.formatNumber(cents / 100, { format: "euro" });
}
