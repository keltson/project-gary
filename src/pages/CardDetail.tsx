import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  lookupCardByName,
  getCachedCardByName,
  cheapestPrinting,
  type CardLookupResult,
} from "@/lib/scryfall";
import AddToListForm from "@/components/AddToListForm";
import { Badge, Panel, Spinner, StatTile } from "@/components/ui";
import { formatDate, formatRelativeTime, formatUsd } from "@/lib/format";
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
    setResult(null);

    lookupCardByName(name)
      .then((res) => {
        setResult(res);
        const cheapest = cheapestPrinting(res.printings);
        setSelectedPrintingId(cheapest?.id ?? res.printings[0]?.id ?? null);
      })
      .catch(async (liveError) => {
        const cached = await getCachedCardByName(name).catch(() => null);
        if (cached) {
          setResult(cached);
          const cheapest = cheapestPrinting(cached.printings);
          setSelectedPrintingId(cheapest?.id ?? cached.printings[0]?.id ?? null);
          return;
        }
        setError(liveError instanceof Error ? liveError.message : "Card not found.");
      })
      .finally(() => setLoading(false));
  }, [name]);

  const cheapest = useMemo(() => (result ? cheapestPrinting(result.printings) : null), [result]);
  const selectedPrinting: Printing | undefined = result?.printings.find(
    (p) => p.id === selectedPrintingId,
  );

  if (loading) return <Spinner />;
  if (error || !result) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <p className="text-sm text-red-400">{error ?? "Card not found."}</p>
        <Link to="/" className="mt-3 inline-block text-sm text-zinc-500 underline">
          Back to search
        </Link>
      </div>
    );
  }

  const { card, printings } = result;
  const isCheapest = selectedPrinting && cheapest && selectedPrinting.id === cheapest.id;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      {result.cachedAt && (
        <div className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-300">
          Live price data is unavailable right now — showing cached data from{" "}
          {formatRelativeTime(result.cachedAt)}. Prices may be stale.
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-semibold text-zinc-100">{card.name}</h1>
        {card.reservedList && <Badge tone="amber">Reserved List</Badge>}
      </div>

      <div className="mt-6 flex flex-col gap-6 sm:flex-row">
        {selectedPrinting?.imageUrl && (
          <img
            src={selectedPrinting.imageUrl}
            alt={`${card.name} — ${selectedPrinting.setName}`}
            className="w-full max-w-[240px] self-start rounded-xl border border-zinc-800 sm:w-56"
          />
        )}

        <div className="flex-1">
          <Panel className="p-4">
            <label className="flex flex-col gap-1 text-xs text-zinc-400">
              Printing
              <select
                value={selectedPrintingId ?? ""}
                onChange={(e) => setSelectedPrintingId(e.target.value)}
                className="w-full rounded border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-sm text-zinc-100"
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
              <div className="mt-4 border-t border-zinc-800 pt-4">
                <div className="grid grid-cols-2 gap-4">
                  <StatTile label="Nonfoil" value={formatUsd(selectedPrinting.priceUsd)} />
                  <StatTile label="Foil" value={formatUsd(selectedPrinting.priceUsdFoil)} />
                </div>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500">
                  <span className="capitalize">{selectedPrinting.rarity}</span>
                  <span>Released {formatDate(selectedPrinting.releasedAt)}</span>
                </div>
              </div>
            )}

            {!isCheapest && cheapest && (
              <p className="mt-4 text-sm text-amber-400">
                This isn't the cheapest available printing.{" "}
                <button onClick={() => setSelectedPrintingId(cheapest.id)} className="underline">
                  View cheapest ({cheapest.setCode.toUpperCase()}, {formatUsd(cheapest.priceUsd)})
                </button>
              </p>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500">
              <span>{printings.length} printings tracked</span>
              {selectedPrinting?.scryfallUri && (
                <a
                  href={selectedPrinting.scryfallUri}
                  target="_blank"
                  rel="noreferrer"
                  className="underline hover:text-zinc-300"
                >
                  View on Scryfall
                </a>
              )}
            </div>
          </Panel>
        </div>
      </div>

      <div className="mt-6">
        <h2 className="mb-2 text-sm font-semibold text-zinc-300">Add to a list</h2>
        {selectedPrinting && (
          <AddToListForm card={card} printings={printings} selectedPrinting={selectedPrinting} />
        )}
      </div>
    </div>
  );
}
