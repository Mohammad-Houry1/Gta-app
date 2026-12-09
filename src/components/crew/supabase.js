import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Null until .env.local has both values; the app then stays in demo mode.
export const supabase = url && key ? createClient(url, key) : null;

// Everyone in the signed-in member's crew (row-level security limits it), you first.
export async function crewMembers(userId) {
  const { data } = await supabase
    .from("profiles")
    .select("id, name, is_admin, crew_id")
    .order("created_at");
  if (!data) return null;
  return [...data.filter(({ id }) => id === userId), ...data.filter(({ id }) => id !== userId)];
}

export async function profileName(userId) {
  const { data } = await supabase.from("profiles").select("name").eq("id", userId).single();
  return data?.name ?? "";
}
