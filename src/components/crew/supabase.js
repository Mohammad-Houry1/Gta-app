import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Null until .env.local has both values; sign-in then shows a setup message.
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

// Signed links (1 hour) to the crew's photos, by user id. Empty until
// 06-locations-photos-drift.sql has run.
export async function crewPhotos(crewId) {
  const { data, error } = await supabase.from("profiles").select("id, photo_at");
  if (error || !data) return {};
  const withPhoto = data.filter(({ photo_at }) => photo_at);
  if (!withPhoto.length) return {};
  const { data: links } = await supabase.storage.from("crew-photos").createSignedUrls(
    withPhoto.map(({ id }) => `${crewId}/${id}.jpg`),
    3600,
  );
  return Object.fromEntries(
    (links ?? [])
      .filter(({ signedUrl }) => signedUrl)
      .map(({ path, signedUrl }, index) => [
        path.split("/")[1].replace(".jpg", ""),
        // The photo's time in the link shows a replaced photo straight away.
        `${signedUrl}&v=${new Date(withPhoto[index].photo_at).getTime()}`,
      ]),
  );
}

// Your photo: cropped square, 256 px, uploaded as JPEG. Null removes it.
export async function savePhoto(crewId, userId, file) {
  const path = `${crewId}/${userId}.jpg`;
  if (!file) {
    await supabase.storage.from("crew-photos").remove([path]);
    return (await supabase.rpc("set_photo", { p_has_photo: false })).error;
  }
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  canvas
    .getContext("2d")
    .drawImage(
      image,
      (image.width - side) / 2,
      (image.height - side) / 2,
      side,
      side,
      0,
      0,
      256,
      256,
    );
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  const { error } = await supabase.storage
    .from("crew-photos")
    .upload(path, blob, { upsert: true, contentType: "image/jpeg" });
  if (error) return error;
  return (await supabase.rpc("set_photo", { p_has_photo: true })).error;
}
