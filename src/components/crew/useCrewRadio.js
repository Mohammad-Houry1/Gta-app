import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase";
import { notifyCrew } from "./usePush";

const page = 100;
const readKey = (userId) => `crew-link:radio-read:${userId}`;

// Adds rows by id, oldest first, without duplicates.
function merge(current, rows) {
  const byId = new Map(current.map((message) => [message.id, message]));
  for (const row of rows) byId.set(row.id, row);
  return [...byId.values()].sort((a, b) => a.created_at.localeCompare(b.created_at));
}

// The crew's Radio: the crew channel, your private chats, and the crew's
// settings (name, vibe, quick phrases). The latest 100 messages load first and
// earlier ones on request; new ones arrive through Supabase Realtime one by one.
export default function useCrewRadio(userId) {
  const [messages, setMessages] = useState([]);
  const [crew, setCrew] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [hasEarlier, setHasEarlier] = useState(false);
  // When you last read each channel ("crew" or a friend's id), kept on this phone.
  const [read, setRead] = useState({});

  const loadCrew = useCallback(async () => {
    const { data } = await supabase
      .from("crews")
      .select("id, name, vibe, quick_phrases")
      .maybeSingle();
    if (data) setCrew(data);
  }, []);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    try {
      setRead(JSON.parse(localStorage.getItem(readKey(userId))) ?? {});
    } catch {
      setRead({});
    }
    supabase
      .from("messages")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(page)
      .then(({ data }) => {
        if (!active) return;
        if (data) {
          setMessages((current) => merge(current, data));
          setHasEarlier(data.length === page);
        }
        setLoaded(true);
      });
    loadCrew();
    const channel = supabase
      .channel("crew-radio")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        ({ new: row }) => setMessages((current) => merge(current, [row])),
      )
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "crews" }, loadCrew);
    channel.subscribe();
    return () => {
      active = false;
      supabase.removeChannel(channel);
      setMessages([]);
      setCrew(null);
      setLoaded(false);
    };
  }, [userId, loadCrew]);

  async function loadEarlier() {
    const oldest = messages[0]?.created_at;
    if (!oldest) return;
    const { data } = await supabase
      .from("messages")
      .select("*")
      .lt("created_at", oldest)
      .order("created_at", { ascending: false })
      .limit(page);
    if (!data) return;
    setMessages((current) => merge(current, data));
    setHasEarlier(data.length === page);
  }

  // Returns the Supabase error, or nothing when it worked. Your message shows
  // straight away; Realtime's copy of it is merged by id.
  async function send({ to = null, body, kind = "text", replyTo = null, missionId = null }) {
    const { data, error } = await supabase
      .from("messages")
      .insert({ recipient: to, body, kind, reply_to: replyTo, mission_id: missionId })
      .select()
      .single();
    if (error) return error;
    if (!data) return;
    setMessages((current) => merge(current, [data]));
    notifyCrew("message", data.id);
  }

  async function setVibe(vibe) {
    const { error } = await supabase.rpc("set_vibe", { p_vibe: vibe });
    if (error) return error;
    await loadCrew();
  }

  // Messages from others since you last opened their channel.
  const lastRead = (message) => read[message.recipient ? message.sender : "crew"] ?? "";
  const isUnread = (message) => message.sender !== userId && message.created_at > lastRead(message);
  const unread = (channel) =>
    messages.filter((message) => isUnread(message) && inChannel(message, channel, userId)).length;
  const unreadTotal = messages.filter(isUnread).length;

  const markRead = useCallback(
    (channel) => {
      setRead((current) => {
        const next = { ...current, [channel ?? "crew"]: new Date().toISOString() };
        localStorage.setItem(readKey(userId), JSON.stringify(next));
        return next;
      });
    },
    [userId],
  );

  return {
    messages,
    crew,
    loaded,
    hasEarlier,
    loadEarlier,
    send,
    setVibe,
    reload: loadCrew,
    unread,
    unreadTotal,
    markRead,
  };
}

// Which messages belong to a channel: null is the crew, otherwise a friend's user id.
export function inChannel(message, channel, userId) {
  if (channel === null) return message.recipient === null;
  return (
    (message.sender === userId && message.recipient === channel) ||
    (message.sender === channel && message.recipient === userId)
  );
}
