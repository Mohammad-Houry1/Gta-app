// Sends a push notification to the crew when someone creates a mission or
// sends a Radio message. The app calls it right after saving the row:
//   supabase.functions.invoke("send-push", { body: { kind: "mission" | "message", id } })
// Needs the secret FIREBASE_SERVICE_ACCOUNT: the Firebase service account JSON.
// Plain JavaScript; Supabase's deploy tool looks for index.ts.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const reply = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

const db = createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));

const base64url = (bytes) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

// A short-lived Google access token for FCM, signed with the service account key.
let cached = null;
async function googleToken(account) {
  if (cached && cached.expires > Date.now() + 60_000) return cached.token;
  const now = Math.floor(Date.now() / 1000);
  const encode = (value) => base64url(new TextEncoder().encode(JSON.stringify(value)));
  const unsigned = `${encode({ alg: "RS256", typ: "JWT" })}.${encode({
    iss: account.client_email,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  })}`;
  const pem = account.private_key.replace(/-----[^-]+-----|\s/g, "");
  const der = Uint8Array.from(atob(pem), (char) => char.charCodeAt(0));
  const key = await crypto.subtle.importKey(
    "pkcs8",
    der,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    key,
    new TextEncoder().encode(unsigned),
  );
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${unsigned}.${base64url(signature)}`,
    }),
  });
  const { access_token: token, expires_in: seconds } = await response.json();
  cached = { token, expires: Date.now() + seconds * 1000 };
  return token;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  const jwt = (request.headers.get("Authorization") ?? "").replace("Bearer ", "");
  const { data } = await db.auth.getUser(jwt);
  const user = data?.user;
  if (!user) return reply(401, { error: "Sign in first." });
  const { kind, id } = await request.json().catch(() => ({}));

  // Only the author of a mission or message can announce it.
  const table = { mission: "missions", message: "messages" }[kind];
  if (!table) return reply(400, { error: "Unknown kind." });
  const { data: row } = await db.from(table).select("*").eq("id", id).maybeSingle();
  if (!row || (row.created_by ?? row.sender) !== user.id)
    return reply(403, { error: "Not yours." });
  const { data: author } = await db.from("profiles").select("name").eq("id", user.id).single();
  const name = author?.name ?? "Your crew";
  const note =
    kind === "mission"
      ? { title: `New mission from ${name}`, body: `${row.title} · ${row.location}` }
      : { title: row.recipient ? `${name} (private)` : `${name} on the Radio`, body: row.body };

  // Everyone in the crew but the author; a private message goes to one person.
  let people = db.from("profiles").select("id").eq("crew_id", row.crew_id).neq("id", user.id);
  if (row.recipient) people = people.eq("id", row.recipient);
  const { data: members } = await people;
  const ids = (members ?? []).map((member) => member.id);
  const { data: phones } = ids.length
    ? await db.from("push_tokens").select("token").in("user_id", ids)
    : { data: [] };
  if (!phones?.length) return reply(200, { sent: 0 });

  const account = JSON.parse(Deno.env.get("FIREBASE_SERVICE_ACCOUNT") ?? "{}");
  if (!account.private_key) return reply(500, { error: "FIREBASE_SERVICE_ACCOUNT is not set." });
  const access = await googleToken(account);
  let sent = 0;
  await Promise.all(
    phones.map(async ({ token }) => {
      const response = await fetch(
        `https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            message: {
              token,
              notification: note,
              data: { kind, id },
              android: { priority: "high" },
            },
          }),
        },
      );
      if (response.ok) sent += 1;
      // The app was uninstalled or the phone got a new token: forget this one.
      else if (response.status === 404) await db.from("push_tokens").delete().eq("token", token);
    }),
  );
  return reply(200, { sent });
});
