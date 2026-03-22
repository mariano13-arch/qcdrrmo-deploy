import { supabase } from "./supabase";

export async function getResponders() {
  const { data, error } = await supabase
    .from("responders")
    .select("*")
    .order("id", { ascending: true });

  if (error) {
    throw error;
  }

  return data || [];
}
