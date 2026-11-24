// The euro format comes from `Intl` (U+00A0 before €): never write a space around an amount by hand.
import { intl } from "@/intl/intl";

/** « 12,50 € », from an amount in euros. */
export function formatEuros(value: number): string {
  return intl.formatNumber(value, { format: "euro" });
}
