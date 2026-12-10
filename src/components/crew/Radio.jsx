import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  ChevronRight,
  MessageCircle,
  Radio as RadioIcon,
  Send,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Portrait } from "./CrewUI";
import { ListSkeleton } from "./Skeletons";
import { inChannel } from "./useCrewRadio";
import styles from "./Radio.module.css";

const time = new Intl.DateTimeFormat("en-LB", { hour: "numeric", minute: "2-digit" });
const day = new Intl.DateTimeFormat("en-LB", { weekday: "short", month: "short", day: "numeric" });
const checkInReplies = ["All good 👍", "Call me", "Busy, later"];
const vibes = [
  "No plans. Good vibes.",
  "Night drive.",
  "Food run?",
  "Who's out tonight?",
  "Staying in.",
  "Beach day.",
];

function Unread({ count }) {
  if (!count) return null;
  return (
    <span className={styles.unread} aria-label={`${count} unread`}>
      {count > 9 ? "9+" : count}
    </span>
  );
}

// The live Radio: the crew channel and a private chat with each friend.
// `members` are the crew, you first; `onSend({ to, body, kind, replyTo })`.
export default function LiveRadio({
  members,
  userId,
  messages,
  loaded,
  phrases,
  vibe,
  channel,
  onChannelChange,
  onSend,
  onSetVibe,
  onOpenMissions,
  unread,
  hasEarlier,
  onEarlier,
  onRead,
}) {
  const [text, setText] = useState("");
  const end = useRef(null);
  const friends = members.slice(1);
  const nameOf = (id) => members.find((member) => member.userId === id);
  const shown = messages.filter((message) => inChannel(message, channel, userId));
  const answered = new Set(
    messages
      .filter(({ kind, sender }) => kind === "reply" && sender === userId)
      .map(({ reply_to }) => reply_to),
  );
  const friend = channel && nameOf(channel);

  // The newest message stays in view, and the open channel counts as read.
  const newest = shown.at(-1)?.id;
  useEffect(() => {
    end.current?.scrollIntoView?.({ block: "end" });
  }, [newest, channel]);
  useEffect(() => {
    if (loaded) onRead(channel);
  }, [loaded, newest, channel, onRead]);

  const send = (body, extra) => onSend({ to: channel, body, ...extra });

  return (
    <div className="radio-layout">
      <section className="chat-panel">
        <div className={styles.channels} role="tablist" aria-label="Radio channels">
          <Button
            variant="ghost"
            role="tab"
            aria-selected={channel === null}
            onClick={() => onChannelChange(null)}
          >
            <Users size={15} aria-hidden="true" /> Crew
            <Unread count={unread(null)} />
          </Button>
          {friends.map(({ userId: id, name }) => (
            <Button
              variant="ghost"
              role="tab"
              key={id}
              aria-selected={channel === id}
              onClick={() => onChannelChange(id)}
            >
              <Portrait name={name} className={styles.chipFace} /> {name}
              <Unread count={unread(id)} />
            </Button>
          ))}
        </div>
        <div className="section-title">
          <h2>
            <RadioIcon size={18} /> {friend ? friend.name.toUpperCase() : "CREW FREQUENCY"}
          </h2>
          <span>{friend ? "PRIVATE CHAT" : "WHOLE CREW"}</span>
        </div>
        <div className={`chat-messages ${styles.messages}`} aria-live="polite">
          {!loaded && <ListSkeleton label="Loading messages" />}
          {loaded && hasEarlier && (
            <Button variant="ghost" className={styles.earlier} onClick={onEarlier}>
              Earlier messages
            </Button>
          )}
          {loaded && shown.length === 0 && (
            <p className={styles.empty}>
              {friend
                ? `Nothing with ${friend.name} yet. Say hi.`
                : friends.length
                  ? "The crew channel is quiet. Say something."
                  : "Invite a friend to start the crew channel."}
            </p>
          )}
          {shown.map((message, index) => {
            const own = message.sender === userId;
            const who = nameOf(message.sender)?.name ?? "Former member";
            const newDay =
              index === 0 ||
              new Date(shown[index - 1].created_at).toDateString() !==
                new Date(message.created_at).toDateString();
            return (
              <div key={message.id}>
                {newDay && <p className={styles.day}>{day.format(new Date(message.created_at))}</p>}
                <div className={`chat-message ${own ? "own" : ""}`} data-kind={message.kind}>
                  <Portrait name={who} />
                  <div>
                    <small>
                      {own ? "You" : who} <span>{time.format(new Date(message.created_at))}</span>
                    </small>
                    <p>
                      {message.kind === "checkin" && <MessageCircle size={13} aria-hidden="true" />}{" "}
                      {message.body}
                    </p>
                    {message.kind === "checkin" && !own && !answered.has(message.id) && (
                      <span className={styles.replies}>
                        {checkInReplies.map((reply) => (
                          <Button
                            variant="outline"
                            key={reply}
                            onClick={() => send(reply, { kind: "reply", replyTo: message.id })}
                          >
                            {reply}
                          </Button>
                        ))}
                      </span>
                    )}
                    {message.kind === "meetup" && (
                      <Button variant="outline" className={styles.open} onClick={onOpenMissions}>
                        Open mission <ChevronRight size={14} aria-hidden="true" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          <span ref={end} />
        </div>
        <form
          className="chat-input"
          onSubmit={(event) => {
            event.preventDefault();
            if (!text.trim()) return;
            send(text.trim());
            setText("");
          }}
        >
          <input
            aria-label={friend ? `Message ${friend.name}` : "Message the crew"}
            placeholder={friend ? `Message ${friend.name}…` : "Tune in to the crew…"}
            maxLength={500}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <Button size="icon" aria-label="Send message" type="submit">
            <Send size={17} />
          </Button>
        </form>
      </section>
      <section>
        <div className="section-title">
          <h2>QUICK TRANSMISSIONS</h2>
          <span>{friend ? `To ${friend.name}` : "To the crew"}</span>
        </div>
        <div className="quick-actions">
          {phrases.map((phrase) => (
            <Button variant="ghost" key={phrase} onClick={() => send(phrase)}>
              {phrase}
              <ArrowUpRight size={16} />
            </Button>
          ))}
        </div>
        <div className="radio-vibe">
          <RadioIcon size={32} />
          <span className="eyebrow">TONIGHT’S FREQUENCY</span>
          <h2>{vibe.toUpperCase()}</h2>
          <Button
            variant="ghost"
            onClick={() => onSetVibe(vibes[(vibes.indexOf(vibe) + 1) % vibes.length])}
          >
            CHANGE THE VIBE <ChevronRight size={15} />
          </Button>
        </div>
      </section>
    </div>
  );
}
