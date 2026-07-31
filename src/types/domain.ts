/**
 * Domain types for Phase 1: card/printing lookup and list management.
 * Mirrors the Supabase schema in supabase/migrations — see PRD Section 5.1
 * for the card-vs-printing granularity decision these types encode.
 */

export type ListType = "collection" | "watchlist";

export type Condition = "NM" | "LP" | "MP" | "HP" | "DMG";

export type Finish = "foil" | "nonfoil";

/** Card-name-level metadata, shared across all printings of a card. */
export interface Card {
  id: string; // Scryfall oracle_id
  name: string;
  reservedList: boolean;
  manaCost: string | null;
  typeLine: string | null;
  oracleText: string | null;
  /** Format name -> "legal" | "not_legal" | "restricted" | "banned", per Scryfall's legalities object. */
  legalities: Record<string, string>;
}

/** A specific printing of a card (set, treatment, etc.). */
export interface Printing {
  id: string; // Scryfall card id (printing-specific)
  cardId: string; // Scryfall oracle_id, FK to Card
  setCode: string;
  setName: string;
  collectorNumber: string;
  rarity: "common" | "uncommon" | "rare" | "mythic" | "special" | "bonus";
  releasedAt: string; // ISO date
  foilAvailable: boolean;
  nonfoilAvailable: boolean;
  specialtyTreatment: string | null; // e.g. "borderless", "showcase", "secret lair"
  artist: string | null;
  imageUrl: string | null;
  priceUsd: number | null;
  priceUsdFoil: number | null;
  scryfallUri: string;
}

export interface List {
  id: string;
  userId: string;
  name: string;
  type: ListType;
  createdAt: string;
}

export interface ListItem {
  id: string;
  listId: string;
  cardId: string;
  printingId: string;
  quantity: number;
  condition: Condition;
  finish: Finish;
  purchasePriceUsd: number | null;
  purchaseDate: string | null; // ISO date
  createdAt: string;
}
