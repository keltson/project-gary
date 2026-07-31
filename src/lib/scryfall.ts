/**
 * Scryfall data-fetching layer (PRD Section 4 / Section 7).
 *
 * Cost-control principle: this module only ever fetches data for a card the
 * user explicitly looked up or added to a list — never bulk catalog data.
 * Results are cached into Supabase (cards_cache / printings_cache) so a
 * repeat lookup doesn't re-hit Scryfall unnecessarily.
 */
import { supabase } from "./supabase";
import type { Card, Printing } from "@/types/domain";

const SCRYFALL_API = "https://api.scryfall.com";

interface ScryfallCard {
  id: string;
  /**
   * Absent on "reversible_card" layout cards (e.g. the Secret Lair "Sol Ring
   * // Sol Ring" reversible promo) — Scryfall puts oracle_id on each face
   * instead of the top-level card object for that layout. Use `oracleId()`
   * rather than reading this field directly.
   */
  oracle_id?: string;
  name: string;
  set: string;
  set_name: string;
  collector_number: string;
  rarity: string;
  released_at: string;
  reserved: boolean;
  finishes: string[];
  frame_effects?: string[];
  promo_types?: string[];
  full_art?: boolean;
  textless?: boolean;
  mana_cost?: string;
  type_line?: string;
  oracle_text?: string;
  artist?: string;
  /** Format name -> "legal" | "not_legal" | "restricted" | "banned". */
  legalities: Record<string, string>;
  image_uris?: { normal?: string; small?: string };
  card_faces?: {
    oracle_id?: string;
    mana_cost?: string;
    type_line?: string;
    oracle_text?: string;
    artist?: string;
    image_uris?: { normal?: string; small?: string };
  }[];
  prices: {
    usd: string | null;
    usd_foil: string | null;
  };
  scryfall_uri: string;
}

/**
 * The oracle_id to use for card-level identity. Falls back to the first
 * face's oracle_id for layouts (like "reversible_card") that omit the
 * top-level field — see the ScryfallCard.oracle_id comment.
 */
function oracleId(card: ScryfallCard): string | null {
  return card.oracle_id ?? card.card_faces?.[0]?.oracle_id ?? null;
}

/**
 * Card-level text fields (mana cost, type, rules text) are absent at the top
 * level for multi-faced layouts (transform, modal DFCs, reversible cards —
 * the same pattern as the missing oracle_id bug above) — Scryfall puts them
 * per-face instead. Join face values with " // " so both sides show.
 */
function faceJoin(
  card: ScryfallCard,
  field: "mana_cost" | "type_line" | "oracle_text",
): string | null {
  if (card[field]) return card[field] as string;
  const faces = card.card_faces?.map((f) => f[field]).filter((v): v is string => !!v);
  return faces?.length ? faces.join(" // ") : null;
}

interface ScryfallList<T> {
  object: "list";
  data: T[];
  has_more?: boolean;
}

interface ScryfallError {
  object: "error";
  details: string;
}

/**
 * Supabase's client throws plain PostgrestError objects, not Error
 * instances — normalize so callers can rely on `instanceof Error` /
 * `e.message` uniformly instead of silently losing the real error.
 */
function asError(e: { message: string; details?: string; hint?: string; code?: string }): Error {
  return new Error(e.details ? `${e.message} (${e.details})` : e.message);
}

async function scryfallFetch<T>(path: string): Promise<T> {
  const res = await fetch(`${SCRYFALL_API}${path}`, {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as ScryfallError | null;
    throw new Error(body?.details ?? `Scryfall request failed: ${res.status}`);
  }
  return res.json() as Promise<T>;
}

function specialtyTreatment(card: ScryfallCard): string | null {
  const treatments: string[] = [];
  if (card.frame_effects?.includes("showcase")) treatments.push("showcase");
  if (card.frame_effects?.includes("borderless") || card.full_art) treatments.push("borderless");
  if (card.promo_types?.includes("secretlair")) treatments.push("secret lair");
  if (card.textless) treatments.push("textless");
  return treatments.length ? treatments.join(", ") : null;
}

function imageUrl(card: ScryfallCard): string | null {
  return card.image_uris?.normal ?? card.card_faces?.[0]?.image_uris?.normal ?? null;
}

function toPrinting(card: ScryfallCard): Printing {
  const cardId = oracleId(card);
  if (!cardId) throw new Error(`Scryfall card "${card.name}" (${card.id}) has no oracle_id.`);
  return {
    id: card.id,
    cardId,
    setCode: card.set,
    setName: card.set_name,
    collectorNumber: card.collector_number,
    rarity: card.rarity as Printing["rarity"],
    releasedAt: card.released_at,
    foilAvailable: card.finishes.includes("foil"),
    nonfoilAvailable: card.finishes.includes("nonfoil"),
    specialtyTreatment: specialtyTreatment(card),
    artist: card.artist ?? card.card_faces?.[0]?.artist ?? null,
    imageUrl: imageUrl(card),
    priceUsd: card.prices.usd ? Number(card.prices.usd) : null,
    priceUsdFoil: card.prices.usd_foil ? Number(card.prices.usd_foil) : null,
    scryfallUri: card.scryfall_uri,
  };
}

function toCard(card: ScryfallCard): Card {
  const id = oracleId(card);
  if (!id) throw new Error(`Scryfall card "${card.name}" (${card.id}) has no oracle_id.`);
  return {
    id,
    name: card.name,
    reservedList: card.reserved,
    manaCost: faceJoin(card, "mana_cost"),
    typeLine: faceJoin(card, "type_line"),
    oracleText: faceJoin(card, "oracle_text"),
    legalities: card.legalities,
  };
}

/** Autocomplete-style name suggestions as the user types a search box. */
export async function autocompleteCardName(query: string): Promise<string[]> {
  if (query.trim().length < 2) return [];
  const result = await scryfallFetch<{ data: string[] }>(
    `/cards/autocomplete?q=${encodeURIComponent(query)}`,
  );
  return result.data;
}

export interface CardLookupResult {
  card: Card;
  printings: Printing[];
  /** Set only when this result was served from cache instead of a live Scryfall fetch. */
  cachedAt?: string;
}

/**
 * Look up a card by exact name and fetch all of its printings.
 * Caches the result into Supabase for subsequent lookups/list adds.
 */
export async function lookupCardByName(name: string): Promise<CardLookupResult> {
  const exact = await scryfallFetch<ScryfallCard>(
    `/cards/named?exact=${encodeURIComponent(name)}`,
  );

  const printingsRes = await scryfallFetch<ScryfallList<ScryfallCard>>(
    `/cards/search?q=${encodeURIComponent(`!"${exact.name}"`)}&unique=prints&order=released`,
  );

  const card = toCard(exact);
  const printings = printingsRes.data.map(toPrinting);

  // Printings sharing a name can carry a different oracle_id than the exact
  // match (e.g. basic lands, some funny/promo variants) — cache a row for
  // every distinct oracle_id actually referenced, not just `exact`'s, or the
  // printings_cache insert below violates its card_id foreign key.
  const cardsById = new Map<string, Card>([[card.id, card]]);
  for (const p of printingsRes.data) {
    const id = oracleId(p);
    if (id && !cardsById.has(id)) cardsById.set(id, toCard(p));
  }

  await cacheCardsAndPrintings([...cardsById.values()], printings);

  return { card, printings };
}

/** Cheapest currently-available printing, per PRD Section 5.2's cheapest-printing indicator. */
export function cheapestPrinting(printings: Printing[]): Printing | null {
  const priced = printings.filter((p) => p.priceUsd != null);
  if (priced.length === 0) return null;
  return priced.reduce((min, p) => (p.priceUsd! < min.priceUsd! ? p : min));
}

async function cacheCardsAndPrintings(cards: Card[], printings: Printing[]): Promise<void> {
  const { error: cardError } = await supabase.from("cards_cache").upsert(
    cards.map((card) => ({
      id: card.id,
      name: card.name,
      reserved_list: card.reservedList,
      mana_cost: card.manaCost,
      type_line: card.typeLine,
      oracle_text: card.oracleText,
      legalities: card.legalities,
      last_fetched_at: new Date().toISOString(),
    })),
  );
  if (cardError) throw asError(cardError);

  const { error: printingsError } = await supabase.from("printings_cache").upsert(
    printings.map((p) => ({
      id: p.id,
      card_id: p.cardId,
      set_code: p.setCode,
      set_name: p.setName,
      collector_number: p.collectorNumber,
      rarity: p.rarity,
      released_at: p.releasedAt,
      foil_available: p.foilAvailable,
      nonfoil_available: p.nonfoilAvailable,
      specialty_treatment: p.specialtyTreatment,
      artist: p.artist,
      image_url: p.imageUrl,
      price_usd: p.priceUsd,
      price_usd_foil: p.priceUsdFoil,
      scryfall_uri: p.scryfallUri,
      last_fetched_at: new Date().toISOString(),
    })),
  );
  if (printingsError) throw asError(printingsError);
}

/** Read a previously-cached card + printings from Supabase without hitting Scryfall. */
export async function getCachedCard(cardId: string): Promise<CardLookupResult | null> {
  const { data: cardRow, error: cardError } = await supabase
    .from("cards_cache")
    .select("*")
    .eq("id", cardId)
    .maybeSingle();
  if (cardError) throw asError(cardError);
  if (!cardRow) return null;

  const { data: printingRows, error: printingsError } = await supabase
    .from("printings_cache")
    .select("*")
    .eq("card_id", cardId)
    .order("released_at", { ascending: false });
  if (printingsError) throw asError(printingsError);

  return {
    card: {
      id: cardRow.id,
      name: cardRow.name,
      reservedList: cardRow.reserved_list,
      manaCost: cardRow.mana_cost,
      typeLine: cardRow.type_line,
      oracleText: cardRow.oracle_text,
      legalities: cardRow.legalities ?? {},
    },
    printings: (printingRows ?? []).map((p) => ({
      id: p.id,
      cardId: p.card_id,
      setCode: p.set_code,
      setName: p.set_name,
      collectorNumber: p.collector_number,
      rarity: p.rarity,
      releasedAt: p.released_at,
      foilAvailable: p.foil_available,
      nonfoilAvailable: p.nonfoil_available,
      specialtyTreatment: p.specialty_treatment,
      artist: p.artist,
      imageUrl: p.image_url,
      priceUsd: p.price_usd,
      priceUsdFoil: p.price_usd_foil,
      scryfallUri: p.scryfall_uri,
    })),
    cachedAt: cardRow.last_fetched_at,
  };
}

/**
 * Same as getCachedCard, but keyed by name — used as the Scryfall-outage
 * fallback path (PRD Section 7: serve last-known cached data with a visible
 * timestamp rather than breaking) when a live lookup by name fails and we
 * don't yet have an oracle_id to key off of.
 */
export async function getCachedCardByName(name: string): Promise<CardLookupResult | null> {
  const { data: cardRow, error: cardError } = await supabase
    .from("cards_cache")
    .select("*")
    .ilike("name", name)
    .maybeSingle();
  if (cardError) throw asError(cardError);
  if (!cardRow) return null;

  return getCachedCard(cardRow.id);
}

/** Look up a single cached printing (with its card name) by printing id, for list displays. */
export async function getCachedPrinting(
  printingId: string,
): Promise<{ printing: Printing; cardName: string } | null> {
  const { data, error } = await supabase
    .from("printings_cache")
    .select("*, cards_cache(name)")
    .eq("id", printingId)
    .maybeSingle();
  if (error) throw asError(error);
  if (!data) return null;

  return {
    cardName: (data.cards_cache as unknown as { name: string })?.name ?? "Unknown card",
    printing: {
      id: data.id,
      cardId: data.card_id,
      setCode: data.set_code,
      setName: data.set_name,
      collectorNumber: data.collector_number,
      rarity: data.rarity,
      releasedAt: data.released_at,
      foilAvailable: data.foil_available,
      nonfoilAvailable: data.nonfoil_available,
      specialtyTreatment: data.specialty_treatment,
      artist: data.artist,
      imageUrl: data.image_url,
      priceUsd: data.price_usd,
      priceUsdFoil: data.price_usd_foil,
      scryfallUri: data.scryfall_uri,
    },
  };
}
