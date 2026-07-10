import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { autocompleteCardName } from "@/lib/scryfall";

export default function Search() {
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    const handle = setTimeout(async () => {
      if (query.trim().length < 2) {
        setSuggestions([]);
        return;
      }
      try {
        setSuggestions(await autocompleteCardName(query));
      } catch {
        setSuggestions([]);
      }
    }, 200);
    return () => clearTimeout(handle);
  }, [query]);

  function goToCard(name: string) {
    navigate(`/card/${encodeURIComponent(name)}`);
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-10">
      <h1 className="mb-4 text-lg font-semibold">Card lookup</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (query.trim()) goToCard(query.trim());
        }}
      >
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search for a card name…"
          className="w-full rounded border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm"
        />
      </form>
      {suggestions.length > 0 && (
        <ul className="mt-2 divide-y divide-zinc-800 rounded border border-zinc-800">
          {suggestions.map((name) => (
            <li key={name}>
              <button
                onClick={() => goToCard(name)}
                className="block w-full px-3 py-2 text-left text-sm hover:bg-zinc-800"
              >
                {name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
