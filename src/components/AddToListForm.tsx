import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { Card, Condition, Printing } from "@/types/domain";
import type { List } from "@/types/domain";
import { getLists, addListItem } from "@/lib/lists";

const CONDITIONS: Condition[] = ["NM", "LP", "MP", "HP", "DMG"];

export default function AddToListForm({
  card,
  printings,
  selectedPrinting,
  onDone,
}: {
  card: Card;
  printings: Printing[];
  selectedPrinting: Printing;
  onDone?: () => void;
}) {
  const [lists, setLists] = useState<List[]>([]);
  const [listId, setListId] = useState("");
  const [printingId, setPrintingId] = useState(selectedPrinting.id);
  const [quantity, setQuantity] = useState(1);
  const [condition, setCondition] = useState<Condition>("NM");
  const [purchasePrice, setPurchasePrice] = useState("");
  const [purchaseDate, setPurchaseDate] = useState("");
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getLists()
      .then((l) => {
        setLists(l);
        if (l.length > 0) setListId(l[0].id);
      })
      .catch(() => setLists([]));
  }, []);

  useEffect(() => {
    setPrintingId(selectedPrinting.id);
  }, [selectedPrinting.id]);

  async function handleSubmit() {
    if (!listId) return;
    setStatus("saving");
    setError(null);
    try {
      await addListItem({
        listId,
        cardId: card.id,
        printingId,
        quantity,
        condition,
        purchasePriceUsd: purchasePrice ? Number(purchasePrice) : null,
        purchaseDate: purchaseDate || null,
      });
      setStatus("saved");
      onDone?.();
    } catch (e) {
      setStatus("error");
      setError(e instanceof Error ? e.message : "Failed to add to list.");
    }
  }

  if (lists.length === 0) {
    return (
      <p className="text-sm text-zinc-500">
        You don't have any lists yet. Create one on the{" "}
        <Link to="/lists" className="underline">
          Lists
        </Link>{" "}
        page first.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded border border-zinc-800 p-4">
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1 text-xs text-zinc-400">
          List
          <select
            value={listId}
            onChange={(e) => setListId(e.target.value)}
            className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-sm text-zinc-100"
          >
            {lists.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.type})
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-xs text-zinc-400">
          Printing
          <select
            value={printingId}
            onChange={(e) => setPrintingId(e.target.value)}
            className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-sm text-zinc-100"
          >
            {printings.map((p) => (
              <option key={p.id} value={p.id}>
                {p.setCode.toUpperCase()} #{p.collectorNumber}
                {p.specialtyTreatment ? ` (${p.specialtyTreatment})` : ""}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-xs text-zinc-400">
          Quantity
          <input
            type="number"
            min={1}
            value={quantity}
            onChange={(e) => setQuantity(Number(e.target.value))}
            className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-sm text-zinc-100"
          />
        </label>

        <label className="flex flex-col gap-1 text-xs text-zinc-400">
          Condition
          <select
            value={condition}
            onChange={(e) => setCondition(e.target.value as Condition)}
            className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-sm text-zinc-100"
          >
            {CONDITIONS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-xs text-zinc-400">
          Purchase price (USD)
          <input
            type="number"
            step="0.01"
            min={0}
            value={purchasePrice}
            onChange={(e) => setPurchasePrice(e.target.value)}
            placeholder="optional"
            className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-sm text-zinc-100"
          />
        </label>

        <label className="flex flex-col gap-1 text-xs text-zinc-400">
          Purchase date
          <input
            type="date"
            value={purchaseDate}
            onChange={(e) => setPurchaseDate(e.target.value)}
            className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-sm text-zinc-100"
          />
        </label>
      </div>

      <button
        onClick={handleSubmit}
        disabled={status === "saving"}
        className="rounded bg-zinc-100 px-3 py-2 text-sm font-medium text-zinc-900 disabled:opacity-50"
      >
        {status === "saving" ? "Adding…" : status === "saved" ? "Added ✓" : "Add to list"}
      </button>
      {error && <p className="text-sm text-red-400">{error}</p>}
    </div>
  );
}
