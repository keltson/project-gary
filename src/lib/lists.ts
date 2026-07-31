import { supabase } from "./supabase";
import type { Condition, Finish, List, ListItem, ListType } from "@/types/domain";

export async function getLists(): Promise<List[]> {
  const { data, error } = await supabase
    .from("lists")
    .select("*")
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((l) => ({
    id: l.id,
    userId: l.user_id,
    name: l.name,
    type: l.type,
    createdAt: l.created_at,
  }));
}

export async function getList(listId: string): Promise<List> {
  const { data, error } = await supabase.from("lists").select("*").eq("id", listId).single();
  if (error) throw error;
  return { id: data.id, userId: data.user_id, name: data.name, type: data.type, createdAt: data.created_at };
}

export async function createList(name: string, type: ListType): Promise<List> {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!userData.user) throw new Error("Must be signed in to create a list.");

  const { data, error } = await supabase
    .from("lists")
    .insert({ name, type, user_id: userData.user.id })
    .select("*")
    .single();
  if (error) throw error;
  return { id: data.id, userId: data.user_id, name: data.name, type: data.type, createdAt: data.created_at };
}

export async function deleteList(listId: string): Promise<void> {
  const { error } = await supabase.from("lists").delete().eq("id", listId);
  if (error) throw error;
}

export async function getListItems(listId: string): Promise<ListItem[]> {
  const { data, error } = await supabase
    .from("list_items")
    .select("*")
    .eq("list_id", listId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((i) => ({
    id: i.id,
    listId: i.list_id,
    cardId: i.card_id,
    printingId: i.printing_id,
    quantity: i.quantity,
    condition: i.condition,
    finish: i.finish,
    purchasePriceUsd: i.purchase_price_usd,
    purchaseDate: i.purchase_date,
    createdAt: i.created_at,
  }));
}

export interface AddListItemInput {
  listId: string;
  cardId: string;
  printingId: string;
  quantity: number;
  condition: Condition;
  finish: Finish;
  purchasePriceUsd?: number | null;
  purchaseDate?: string | null;
}

export async function addListItem(input: AddListItemInput): Promise<ListItem> {
  const { data, error } = await supabase
    .from("list_items")
    .insert({
      list_id: input.listId,
      card_id: input.cardId,
      printing_id: input.printingId,
      quantity: input.quantity,
      condition: input.condition,
      finish: input.finish,
      purchase_price_usd: input.purchasePriceUsd ?? null,
      purchase_date: input.purchaseDate ?? null,
    })
    .select("*")
    .single();
  if (error) throw error;
  return {
    id: data.id,
    listId: data.list_id,
    cardId: data.card_id,
    printingId: data.printing_id,
    quantity: data.quantity,
    condition: data.condition,
    finish: data.finish,
    purchasePriceUsd: data.purchase_price_usd,
    purchaseDate: data.purchase_date,
    createdAt: data.created_at,
  };
}

export async function updateListItem(
  itemId: string,
  updates: Partial<
    Pick<ListItem, "quantity" | "condition" | "finish" | "purchasePriceUsd" | "purchaseDate">
  >,
): Promise<void> {
  const { error } = await supabase
    .from("list_items")
    .update({
      ...(updates.quantity != null ? { quantity: updates.quantity } : {}),
      ...(updates.condition != null ? { condition: updates.condition } : {}),
      ...(updates.finish != null ? { finish: updates.finish } : {}),
      ...(updates.purchasePriceUsd !== undefined ? { purchase_price_usd: updates.purchasePriceUsd } : {}),
      ...(updates.purchaseDate !== undefined ? { purchase_date: updates.purchaseDate } : {}),
    })
    .eq("id", itemId);
  if (error) throw error;
}

export async function removeListItem(itemId: string): Promise<void> {
  const { error } = await supabase.from("list_items").delete().eq("id", itemId);
  if (error) throw error;
}
