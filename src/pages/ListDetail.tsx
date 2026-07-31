import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getList, getListItems, removeListItem } from "@/lib/lists";
import { enrichListItems, totalQuantity, totalValue, type EnrichedItem } from "@/lib/enrichedItems";
import { EmptyState, Panel, Spinner, StatTile } from "@/components/ui";
import { formatDate, formatUsd } from "@/lib/format";
import type { List } from "@/types/domain";

export default function ListDetail() {
  const { listId } = useParams<{ listId: string }>();
  const [list, setList] = useState<List | null>(null);
  const [items, setItems] = useState<EnrichedItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!listId) return;
    setItems(null);
    setError(null);
    Promise.all([getList(listId), getListItems(listId).then(enrichListItems)])
      .then(([l, enriched]) => {
        setList(l);
        setItems(enriched);
      })
      .catch((e) => {
        setError(e instanceof Error ? e.message : "Failed to load list.");
        setItems([]);
      });
  }, [listId]);

  const isWishlist = list?.type === "watchlist";

  async function handleRemove(itemId: string) {
    await removeListItem(itemId);
    setItems((prev) => prev?.filter((e) => e.item.id !== itemId) ?? null);
  }

  if (items === null) return <Spinner />;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Link to="/lists" className="text-sm text-zinc-500 hover:underline">
        ← Back to dashboard
      </Link>

      <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-xl font-semibold text-zinc-100">List items</h1>
        {items.length > 0 && (
          <div className="flex gap-6">
            <StatTile label="Value" value={formatUsd(totalValue(items))} />
            <StatTile label="Copies" value={totalQuantity(items)} />
          </div>
        )}
      </div>

      {error && <p className="mt-3 text-sm text-red-400">{error}</p>}

      {items.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="No cards yet"
            description={
              <>
                Search for a card and add it to this list.
              </>
            }
            action={
              <Link to="/" className="rounded bg-zinc-100 px-3 py-2 text-sm font-medium text-zinc-900 hover:bg-white">
                Search for a card
              </Link>
            }
          />
        </div>
      ) : (
        <>
          {/* Mobile: card list */}
          <ul className="mt-6 flex flex-col gap-2 sm:hidden">
            {items.map(({ item, cardName, setCode, priceUsd }) => (
              <li key={item.id}>
                <Panel className="flex items-center justify-between gap-3 p-3">
                  <div className="min-w-0">
                    <Link
                      to={`/card/${encodeURIComponent(cardName)}`}
                      className="truncate text-sm font-medium text-zinc-100 hover:underline"
                    >
                      {cardName}
                    </Link>
                    <div className="mt-0.5 text-xs text-zinc-500">
                      {setCode.toUpperCase()} · {item.quantity}×
                      {!isWishlist && <> {item.condition} ·</>}{" "}
                      <span className="capitalize">{item.finish}</span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <div className="text-sm font-medium tabular-nums text-zinc-100">
                      {formatUsd(priceUsd)}
                    </div>
                    <button
                      onClick={() => handleRemove(item.id)}
                      className="text-xs text-zinc-500 hover:text-red-400"
                    >
                      Remove
                    </button>
                  </div>
                </Panel>
              </li>
            ))}
          </ul>

          {/* Desktop: table */}
          <Panel className="mt-6 hidden overflow-hidden sm:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-900/60 text-xs uppercase tracking-wide text-zinc-500">
                <tr>
                  <th className="px-4 py-2 font-medium">Card</th>
                  <th className="px-4 py-2 font-medium">Set</th>
                  <th className="px-4 py-2 font-medium">Qty</th>
                  {!isWishlist && <th className="px-4 py-2 font-medium">Cond.</th>}
                  <th className="px-4 py-2 font-medium">Finish</th>
                  <th className="px-4 py-2 font-medium">{isWishlist ? "Added" : "Purchase"}</th>
                  <th className="px-4 py-2 font-medium">Current</th>
                  <th className="px-4 py-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {items.map(({ item, cardName, setCode, priceUsd }) => (
                  <tr key={item.id} className="hover:bg-zinc-900/40">
                    <td className="px-4 py-2 text-zinc-100">
                      <Link to={`/card/${encodeURIComponent(cardName)}`} className="hover:underline">
                        {cardName}
                      </Link>
                    </td>
                    <td className="px-4 py-2 uppercase text-zinc-400">{setCode}</td>
                    <td className="px-4 py-2 tabular-nums">{item.quantity}</td>
                    {!isWishlist && <td className="px-4 py-2">{item.condition}</td>}
                    <td className="px-4 py-2 capitalize">{item.finish}</td>
                    <td className="px-4 py-2 tabular-nums text-zinc-400">
                      {isWishlist ? formatDate(item.createdAt) : formatUsd(item.purchasePriceUsd)}
                    </td>
                    <td className="px-4 py-2 tabular-nums font-medium text-zinc-100">
                      {formatUsd(priceUsd)}
                    </td>
                    <td className="px-4 py-2 text-right">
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
          </Panel>
        </>
      )}
    </div>
  );
}
