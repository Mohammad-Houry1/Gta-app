import { useEffect } from "react";
import { supabase } from "./supabase";

// Android app only: once you're signed in, the phone asks for notification
// permission and registers for push, so new missions and Radio messages reach
// it even when the app is closed. The web app has no push plugin and skips it.
let registered = null;

export function usePush(userId) {
  useEffect(() => {
    const push = globalThis.Capacitor?.Plugins?.PushNotifications;
    if (!push || !userId || !supabase) return;
    const listener = push.addListener("registration", ({ value }) => {
      registered = value;
      supabase.rpc("register_push_token", { p_token: value, p_platform: "android" }).then(() => {});
    });
    (async () => {
      let { receive } = await push.checkPermissions();
      if (receive.startsWith("prompt")) ({ receive } = await push.requestPermissions());
      if (receive === "granted") await push.register();
    })().catch(() => {});
    return () => {
      listener.then((handle) => handle.remove());
    };
  }, [userId]);
}

// Signing out: the phone forgets its push token first, while the session can
// still prove whose phone it is, then `then` signs out. Without a token (the
// web app) it signs out straight away.
export function forgetPush(then) {
  if (!registered || !supabase) return then();
  const token = registered;
  registered = null;
  supabase.rpc("unregister_push_token", { p_token: token }).then(then, then);
}

// Tells the crew about a mission or message you just saved. Fire and forget:
// the save already worked, so a failed push never shows as an error.
export function notifyCrew(kind, id) {
  supabase?.functions?.invoke("send-push", { body: { kind, id } }).catch(() => {});
}
