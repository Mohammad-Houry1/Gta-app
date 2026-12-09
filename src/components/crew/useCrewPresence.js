import { useEffect, useRef, useState } from "react";
import { supabase } from "./supabase";

// Which crew members have the app open right now, and the availability each
// picked in Settings, through Supabase Realtime Presence. Returns { [userId]: availability }.
// ponytail: the channel is named after the crew's unguessable id, not locked down by
// a policy; switch to a private channel if presence ever carries more than this.
export default function useCrewPresence(userId, crewId, availability) {
  const [present, setPresent] = useState({});
  const channelRef = useRef(null);
  const latest = useRef(availability);
  latest.current = availability;

  useEffect(() => {
    if (!userId || !crewId) return;
    const channel = supabase.channel(`crew-presence:${crewId}`, {
      config: { presence: { key: userId } },
    });
    channel
      .on("presence", { event: "sync" }, () =>
        setPresent(
          Object.fromEntries(
            Object.entries(channel.presenceState()).map(([id, [state]]) => [
              id,
              state?.availability ?? "Available",
            ]),
          ),
        ),
      )
      .subscribe((status) => {
        if (status !== "SUBSCRIBED") return;
        channelRef.current = channel;
        channel.track({ availability: latest.current });
      });
    return () => {
      channelRef.current = null;
      supabase.removeChannel(channel);
      setPresent({});
    };
  }, [userId, crewId]);

  // A new availability goes out on the open channel without reconnecting.
  useEffect(() => {
    channelRef.current?.track({ availability });
  }, [availability]);

  return present;
}
