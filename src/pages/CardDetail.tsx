import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { lookupCardByName, cheapestPrinting, type CardLookupResult } from "@/lib/scryfall";
import AddToListForm from "@/components/AddToListForm";
import type { Printing } from "@/types/domain";

export default function CardDetail() {
  const { name } = useParams<{ name: string }>();
  const [result, setResult] = useState<CardLookupResult | null>(null);
  const [selectedPrintingId, setSelectedPrintingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!name) return;
    setLoading(true);
    setError(null);
    lookupCardByName(name)
      .then((res) => {
        setResult(res);
        const cheapest = cheapestPrinting(res.printings);
        setSelectedPrintingId(cheapest?.id ?? res.printings[0]?.id ?? null);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Card not found."))
      .finally(() => setLoading(false));
  }, [name]);

  const cheapest = useMemo(() => (result ? cheapestPrinting(result.printings) : null), [result]);
  const selectedPrinting: Printing | undefined = result?.printings.find(
    (p) => p.id === selectedPrintingId,
  );

  if (loading) return <div className="px-4 py-16 text-center text-sm text-zinc-500">Loading…</div>;
  if (error || !result) {
    return (
      <div className="px-4 py-16 text-center text-sm text-red-400">{error ?? "Card not found."}</div>
    );
  }

  const { card, printings } = result;
  const isCheapest = selectedPrinting && cheapest && selectedPrinting.id === cheapest.id;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-semibold">{card.name}</h1>
      <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm text-zinc-400 sm:grid-cols-4">
        <div>
          <dt className="text-zinc-500">Printings</dt>
          <dd>{printings.length}</dd>
        </div>
        <div>
          <dt className="text-zinc-500">First printed</dt>
          <dd>{printings[printings.length - 1]?.releasedAt ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-zinc-500">Reserved List</dt>
          <dd>{card.reservedList ? "Yes" : "No"}</dd>
        </div>
        <div>
          <dt className="text-zinc-500">Rarity (this printing)</dt>
          <dd className="capitalize">{selectedPrinting?.rarity ?? "—"}</dd>
        </div>
      </dl>

      <div className="mt-6 flex flex-col gap-4 sm:flex-row">
        {selectedPrinting?.imageUrl && (
          <img
            src={selectedPrinting.imageUrl}
            alt={`${card.name} — ${selectedPrinting.setName}`}
            className="w-48 rounded-lg border border-zinc-800"
          />
        )}

        <div className="flex-1">
          <label className="flex flex-col gap-1 text-xs text-zinc-400">
            Printing
            <select
              value={selectedPrintingId ?? ""}
              onChange={(e) => setSelectedPrintingId(e.target.value)}
              className="max-w-sm rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-sm text-zinc-100"
            >
              {printings.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.setName} ({p.setCode.toUpperCase()}) #{p.collectorNumber}
                  {p.specialtyTreatment ? ` — ${p.specialtyTreatment}` : ""}
                </option>
              ))}
            </select>
          </label>

          {selectedPrinting && (
            <div className="mt-4 flex gap-6">
              <div>
                <div className="text-xs text-zinc-500">Nonfoil</div>
                <div className="text-lg font-medium">
                  {selectedPrinting.priceUsd != null ? `$${selectedPrinting.priceUsd.toFixed(2)}` : "—"}
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-500">Foil</div>
                <div className="text-lg font-medium">
                  {selectedPrinting.priceUsdFoil != null
                    ? `$${selectedPrinting.priceUsdFoil.toFixed(2)}`
                    : "—"}
                </div>
              </div>
            </div>
          )}

          {!isCheapest && cheapest && (
            <p className="mt-3 text-sm text-amber-400">
              This isn't the cheapest available printing.{" "}
              <button
                onClick={() => setSelectedPrintingId(cheapest.id)}
                className="underline"
              >
                View cheapest ({cheapest.setCode.toUpperCase()}, $
                {cheapest.priceUsd?.toFixed(2)})
              </button>
            </p>
          )}

          {selectedPrinting?.scryfallUri && (
            <a
              href={selectedPrinting.scryfallUri}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-block text-sm text-zinc-500 underline"
            >
              View on Scryfall
            </a>
          )}
        </div>
      </div>

      <div className="mt-8">
        <h2 className="mb-2 text-sm font-semibold text-zinc-300">Add to a list</h2>
        {selectedPrinting && (
          <AddToListForm card={card} printings={printings} selectedPrinting={selectedPrinting} />
        )}
      </div>
    </div>
  );
}
