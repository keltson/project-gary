import { getCachedPrinting } from "./scryfall";
import type { ListItem } from "@/types/domain";

export interface EnrichedItem {
  item: ListItem;
  cardName: string;
  setCode: string;
  priceUsd: number | null;
}

/** Attach display name, set, and current price to raw list items via the printing cache. */
export async function enrichListItems(items: ListItem[]): Promise<EnrichedItem[]> {
  return Promise.all(
    items.map(async (item) => {
      const cached = await getCachedPrinting(item.printingId);
      const priceUsd =
        item.finish === "foil"
          ? (cached?.printing.priceUsdFoil ?? null)
          : (cached?.printing.priceUsd ?? null);
      return {
        item,
        cardName: cached?.cardName ?? "Unknown card",
        setCode: cached?.printing.setCode ?? "—",
        priceUsd,
      };
    }),
  );
}

export function totalValue(items: EnrichedItem[]): number {
  return items.reduce((sum, e) => sum + (e.priceUsd ?? 0) * e.item.quantity, 0);
}

export function totalQuantity(items: EnrichedItem[]): number {
  return items.reduce((sum, e) => sum + e.item.quantity, 0);
}
