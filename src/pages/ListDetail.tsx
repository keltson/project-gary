import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { ListItem } from "@/types/domain";
import { getListItems, removeListItem } from "@/lib/lists";
import { getCachedPrinting } from "@/lib/scryfall";

interface EnrichedItem {
  item: ListItem;
  cardName: string;
  setCode: string;
  priceUsd: number | null;
}

export default function ListDetail() {
  const { listId } = useParams<{ listId: string }>();
  const [items, setItems] = useState<EnrichedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!listId) return;
    setLoading(true);
    setError(null);
    getListItems(listId)
      .then(async (rawItems) => {
        const enriched = await Promise.all(
          rawItems.map(async (item) => {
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
        setItems(enriched);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load list."))
      .finally(() => setLoading(false));
  }, [listId]);

  async function handleRemove(itemId: string) {
    await removeListItem(itemId);
    setItems((prev) => prev.filter((e) => e.item.id !== itemId));
  }

  if (loading) return <div className="px-4 py-16 text-center text-sm text-zinc-500">Loading…</div>;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Link to="/lists" className="text-sm text-zinc-500 hover:underline">
        ← Back to lists
      </Link>
      <h1 className="mt-2 text-lg font-semibold">List items</h1>

      {error && <p className="mt-3 text-sm text-red-400">{error}</p>}

      {items.length === 0 ? (
        <p className="mt-6 text-sm text-zinc-500">
          No cards yet.{" "}
          <Link to="/" className="underline">
            Search for a card
          </Link>{" "}
          to add one.
        </p>
      ) : (
        <table className="mt-6 w-full text-left text-sm">
          <thead className="text-xs uppercase text-zinc-500">
            <tr>
              <th className="pb-2">Card</th>
              <th className="pb-2">Set</th>
              <th className="pb-2">Qty</th>
              <th className="pb-2">Cond.</th>
              <th className="pb-2">Finish</th>
              <th className="pb-2">Purchase</th>
              <th className="pb-2">Current</th>
              <th className="pb-2"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800">
            {items.map(({ item, cardName, setCode, priceUsd }) => (
              <tr key={item.id}>
                <td className="py-2">{cardName}</td>
                <td className="py-2 uppercase text-zinc-400">{setCode}</td>
                <td className="py-2">{item.quantity}</td>
                <td className="py-2">{item.condition}</td>
                <td className="py-2 capitalize">{item.finish}</td>
                <td className="py-2 text-zinc-400">
                  {item.purchasePriceUsd != null ? `$${item.purchasePriceUsd.toFixed(2)}` : "—"}
                </td>
                <td className="py-2">{priceUsd != null ? `$${priceUsd.toFixed(2)}` : "—"}</td>
                <td className="py-2 text-right">
                  <button
                    onClick={() => handleRemove(item.id)}
                    className="text-xs text-zinc-500 hover:text-red-400"
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
