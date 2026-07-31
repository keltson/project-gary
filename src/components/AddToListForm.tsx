import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { Card, Condition, Finish, Printing } from "@/types/domain";
import type { List } from "@/types/domain";
import { getLists, addListItem } from "@/lib/lists";
import { Panel } from "@/components/ui";

const CONDITIONS: Condition[] = ["NM", "LP", "MP", "HP", "DMG"];

function defaultFinish(printing: Printing): Finish {
  return printing.nonfoilAvailable ? "nonfoil" : "foil";
}

const fieldClass =
  "rounded border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-sm text-zinc-100 focus:border-zinc-500 focus:outline-none";
const labelClass = "flex flex-col gap-1 text-xs text-zinc-400";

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
  const [finish, setFinish] = useState<Finish>(defaultFinish(selectedPrinting));
  const [purchasePrice, setPurchasePrice] = useState("");
  const [purchaseDate, setPurchaseDate] = useState("");
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  const chosenPrinting = printings.find((p) => p.id === printingId) ?? selectedPrinting;
  const selectedList = lists.find((l) => l.id === listId);
  const isWishlist = selectedList?.type === "watchlist";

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
    setFinish(defaultFinish(selectedPrinting));
  }, [selectedPrinting.id]);

  useEffect(() => {
    // If the newly-chosen printing doesn't offer the currently selected
    // finish (e.g. switching off a foil-only promo printing), fall back to
    // whichever finish that printing actually offers.
    const stillValid =
      (finish === "foil" && chosenPrinting.foilAvailable) ||
      (finish === "nonfoil" && chosenPrinting.nonfoilAvailable);
    if (!stillValid) setFinish(defaultFinish(chosenPrinting));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosenPrinting.id]);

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
        finish,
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
      <Panel className="p-4">
        <p className="text-sm text-zinc-500">
          You don't have any lists yet. Create one on the{" "}
          <Link to="/lists" className="underline">
            Lists
          </Link>{" "}
          page first.
        </p>
      </Panel>
    );
  }

  return (
    <Panel className="flex flex-col gap-4 p-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <label className={labelClass}>
          List
          <select value={listId} onChange={(e) => setListId(e.target.value)} className={fieldClass}>
            {lists.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.type})
              </option>
            ))}
          </select>
        </label>

        <label className={labelClass}>
          Printing
          <select
            value={printingId}
            onChange={(e) => setPrintingId(e.target.value)}
            className={fieldClass}
          >
            {printings.map((p) => (
              <option key={p.id} value={p.id}>
                {p.setCode.toUpperCase()} #{p.collectorNumber}
                {p.specialtyTreatment ? ` (${p.specialtyTreatment})` : ""}
              </option>
            ))}
          </select>
        </label>

        <label className={labelClass}>
          Quantity
          <input
            type="number"
            min={1}
            value={quantity}
            onChange={(e) => setQuantity(Number(e.target.value))}
            className={fieldClass}
          />
        </label>

        {!isWishlist && (
          <label className={labelClass}>
            Condition
            <select
              value={condition}
              onChange={(e) => setCondition(e.target.value as Condition)}
              className={fieldClass}
            >
              {CONDITIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        )}

        <label className={labelClass}>
          Finish
          <select value={finish} onChange={(e) => setFinish(e.target.value as Finish)} className={fieldClass}>
            {chosenPrinting.nonfoilAvailable && <option value="nonfoil">Non-foil</option>}
            {chosenPrinting.foilAvailable && <option value="foil">Foil</option>}
          </select>
        </label>

        <label className={labelClass}>
          Purchase price (USD)
          <input
            type="number"
            step="0.01"
            min={0}
            value={purchasePrice}
            onChange={(e) => setPurchasePrice(e.target.value)}
            placeholder="optional"
            className={fieldClass}
          />
        </label>

        {!isWishlist && (
          <label className={`${labelClass} col-span-2 sm:col-span-1`}>
            Purchase date (optional)
            <input
              type="date"
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
              className={fieldClass}
            />
          </label>
        )}
      </div>

      {isWishlist && (
        <p className="text-xs text-zinc-500">
          Watchlist items track when they were added automatically — no purchase details needed.
        </p>
      )}

      <div className="flex items-center gap-3">
        <button
          onClick={handleSubmit}
          disabled={status === "saving"}
          className="rounded bg-zinc-100 px-4 py-2 text-sm font-medium text-zinc-900 hover:bg-white disabled:opacity-50"
        >
          {status === "saving" ? "Adding…" : status === "saved" ? "Added ✓" : "Add to list"}
        </button>
        {error && <p className="text-sm text-red-400">{error}</p>}
      </div>
    </Panel>
  );
}
