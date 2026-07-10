import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import type { List, ListType } from "@/types/domain";
import { createList, deleteList, getLists } from "@/lib/lists";

export default function Lists() {
  const [lists, setLists] = useState<List[]>([]);
  const [name, setName] = useState("");
  const [type, setType] = useState<ListType>("collection");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  function refresh() {
    setLoading(true);
    getLists()
      .then(setLists)
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load lists."))
      .finally(() => setLoading(false));
  }

  useEffect(refresh, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    await createList(name.trim(), type);
    setName("");
    refresh();
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this list and all its items?")) return;
    await deleteList(id);
    refresh();
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="text-lg font-semibold">Your lists</h1>

      <form onSubmit={handleCreate} className="mt-4 flex gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="List name"
          className="flex-1 rounded border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm"
        />
        <select
          value={type}
          onChange={(e) => setType(e.target.value as ListType)}
          className="rounded border border-zinc-700 bg-zinc-900 px-2 py-2 text-sm"
        >
          <option value="collection">Collection</option>
          <option value="watchlist">Watchlist</option>
        </select>
        <button type="submit" className="rounded bg-zinc-100 px-3 py-2 text-sm font-medium text-zinc-900">
          Create
        </button>
      </form>

      {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
      {loading ? (
        <p className="mt-6 text-sm text-zinc-500">Loading…</p>
      ) : lists.length === 0 ? (
        <p className="mt-6 text-sm text-zinc-500">No lists yet — create one above.</p>
      ) : (
        <ul className="mt-6 divide-y divide-zinc-800 rounded border border-zinc-800">
          {lists.map((l) => (
            <li key={l.id} className="flex items-center justify-between px-3 py-2">
              <Link to={`/lists/${l.id}`} className="text-sm hover:underline">
                {l.name} <span className="text-zinc-500">({l.type})</span>
              </Link>
              <button
                onClick={() => handleDelete(l.id)}
                className="text-xs text-zinc-500 hover:text-red-400"
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
