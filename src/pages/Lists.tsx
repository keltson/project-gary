import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import type { List, ListType } from "@/types/domain";
import { createList, deleteList, getListItems, getLists } from "@/lib/lists";
import { enrichListItems, totalQuantity, totalValue } from "@/lib/enrichedItems";
import { Badge, EmptyState, PageHeader, Panel, Spinner, StatTile } from "@/components/ui";
import { formatUsd } from "@/lib/format";

interface ListSummary {
  list: List;
  itemCount: number;
  totalQty: number;
  value: number;
}

export default function Lists() {
  const [summaries, setSummaries] = useState<ListSummary[] | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<ListType>("collection");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    setError(null);
    try {
      const lists = await getLists();
      const withTotals = await Promise.all(
        lists.map(async (list) => {
          const items = await getListItems(list.id);
          const enriched = await enrichListItems(items);
          return {
            list,
            itemCount: enriched.length,
            totalQty: totalQuantity(enriched),
            value: totalValue(enriched),
          };
        }),
      );
      setSummaries(withTotals);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load lists.");
      setSummaries([]);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      await createList(name.trim(), type);
      setName("");
      await refresh();
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this list and all its items?")) return;
    await deleteList(id);
    refresh();
  }

  const portfolioValue = summaries?.reduce((sum, s) => sum + s.value, 0) ?? 0;
  const collectionValue =
    summaries?.filter((s) => s.list.type === "collection").reduce((sum, s) => sum + s.value, 0) ?? 0;
  const watchlistValue =
    summaries?.filter((s) => s.list.type === "watchlist").reduce((sum, s) => sum + s.value, 0) ?? 0;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <PageHeader title="Dashboard" description="Your collections and watchlists at a glance." />

      {summaries && summaries.length > 0 && (
        <Panel className="mt-6 grid grid-cols-2 gap-6 p-4 sm:grid-cols-3">
          <StatTile label="Total value" value={formatUsd(portfolioValue)} />
          <StatTile label="Collections" value={formatUsd(collectionValue)} />
          <StatTile label="Watchlists" value={formatUsd(watchlistValue)} />
        </Panel>
      )}

      <form onSubmit={handleCreate} className="mt-6 flex flex-wrap gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New list name"
          className="min-w-0 flex-1 rounded border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-zinc-500 focus:outline-none"
        />
        <select
          value={type}
          onChange={(e) => setType(e.target.value as ListType)}
          className="rounded border border-zinc-700 bg-zinc-900 px-2 py-2 text-sm text-zinc-100"
        >
          <option value="collection">Collection</option>
          <option value="watchlist">Watchlist</option>
        </select>
        <button
          type="submit"
          disabled={creating}
          className="rounded bg-zinc-100 px-3 py-2 text-sm font-medium text-zinc-900 hover:bg-white disabled:opacity-50"
        >
          {creating ? "Creating…" : "Create"}
        </button>
      </form>

      {error && <p className="mt-3 text-sm text-red-400">{error}</p>}

      {summaries === null ? (
        <Spinner />
      ) : summaries.length === 0 ? (
        <div className="mt-6">
          <EmptyState title="No lists yet" description="Create a collection or watchlist above to get started." />
        </div>
      ) : (
        <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {summaries.map(({ list, itemCount, totalQty, value }) => (
            <li key={list.id}>
              <Panel className="group relative flex h-full flex-col justify-between p-4 transition hover:border-zinc-600">
                <Link to={`/lists/${list.id}`} className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium text-zinc-100">{list.name}</span>
                    <Badge tone={list.type === "collection" ? "blue" : "amber"}>{list.type}</Badge>
                  </div>
                  <div className="flex items-end justify-between">
                    <StatTile label="Value" value={formatUsd(value)} />
                    <div className="text-right text-xs text-zinc-500">
                      {itemCount} {itemCount === 1 ? "card" : "cards"}
                      {totalQty !== itemCount && <div>{totalQty} total copies</div>}
                    </div>
                  </div>
                </Link>
                <button
                  onClick={() => handleDelete(list.id)}
                  className="absolute right-3 top-3 text-xs text-zinc-600 opacity-0 transition hover:text-red-400 group-hover:opacity-100"
                >
                  Delete
                </button>
              </Panel>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
