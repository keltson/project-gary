import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { autocompleteCardName } from "@/lib/scryfall";
import { PageHeader } from "@/components/ui";

export default function Search() {
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [searching, setSearching] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const handle = setTimeout(async () => {
      if (query.trim().length < 2) {
        setSuggestions([]);
        setSearching(false);
        return;
      }
      setSearching(true);
      try {
        setSuggestions(await autocompleteCardName(query));
      } catch {
        setSuggestions([]);
      } finally {
        setSearching(false);
      }
    }, 200);
    return () => clearTimeout(handle);
  }, [query]);

  function goToCard(name: string) {
    navigate(`/card/${encodeURIComponent(name)}`);
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-8 sm:py-12">
      <PageHeader
        title="Card lookup"
        description="Search for a card to see current prices across every printing."
      />

      <form
        className="relative mt-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (query.trim()) goToCard(query.trim());
        }}
      >
        <svg
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <circle cx="9" cy="9" r="6" />
          <path d="M17 17l-3.5-3.5" strokeLinecap="round" />
        </svg>
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search for a card name…"
          className="w-full rounded-lg border border-zinc-700 bg-zinc-900 py-2.5 pl-9 pr-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-500 focus:outline-none"
        />
      </form>

      {searching && <p className="mt-3 text-xs text-zinc-500">Searching…</p>}

      {suggestions.length > 0 && (
        <ul className="mt-3 divide-y divide-zinc-800 overflow-hidden rounded-lg border border-zinc-800">
          {suggestions.map((name) => (
            <li key={name}>
              <button
                onClick={() => goToCard(name)}
                className="flex w-full items-center justify-between px-4 py-3 text-left text-sm text-zinc-200 hover:bg-zinc-800/60"
              >
                {name}
                <span className="text-zinc-600">→</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {!searching && query.trim().length >= 2 && suggestions.length === 0 && (
        <p className="mt-4 text-sm text-zinc-500">
          No autocomplete matches — press Enter to look up "{query.trim()}" directly.
        </p>
      )}
    </div>
  );
}
