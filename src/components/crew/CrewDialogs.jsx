import * as Dialog from "@radix-ui/react-dialog";
import {
  Check,
  ChevronRight,
  Coffee,
  Copy,
  Heart,
  Link2,
  LockKeyhole,
  MessageCircle,
  Send,
  Shield,
  Target,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Portrait } from "./CrewUI";

const titles = {
  profile: "Crew profile",
  create: "New mission",
  invite: "Invite a friend",
  notifications: "Notifications",
  favor: "Optional objective",
  auth: "Sign in preview",
};

export default function CrewDialogs({
  modal,
  selected,
  notify,
  onClose,
  onCreate,
  onSignIn,
  onOpenNotification,
}) {
  return (
    <Dialog.Root
      open={Boolean(modal)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="crew-modal" aria-describedby={undefined}>
          <Dialog.Title className="sr-only">{titles[modal]}</Dialog.Title>
          <Dialog.Close asChild>
            <Button className="modal-close" variant="ghost" size="icon" aria-label="Close dialog">
              <X size={20} />
            </Button>
          </Dialog.Close>
          {modal === "profile" && (
            <>
              <div className="profile-heading">
                <Portrait person={selected.id} className="profile-portrait" />
                <div>
                  <span className="eyebrow">{selected.role}</span>
                  <h2>{selected.name}</h2>
                  <p>
                    {selected.status} · {selected.distance}
                  </p>
                </div>
              </div>
              <div className="profile-meter">
                <span>
                  <Heart size={16} /> RELATIONSHIP <strong>{selected.relationship}%</strong>
                </span>
                <progress max="100" value={selected.relationship} />
              </div>
              <div className="profile-facts">
                <span>
                  PLAYER XP<strong>{selected.xp.toLocaleString()}</strong>
                </span>
                <span>
                  CREW RANK<strong>DAY ONES</strong>
                </span>
              </div>
              <div className="modal-actions">
                <Button
                  variant="ghost"
                  className="check-in"
                  onClick={() => notify(`CHECK IN SENT · ${selected.name}`)}
                >
                  <MessageCircle size={17} /> CHECK IN
                </Button>
                <Button
                  variant="ghost"
                  className="meet-up"
                  onClick={() => {
                    notify(`MEET UP INVITATION SENT · ${selected.name}`);
                    onClose();
                  }}
                >
                  <Users size={16} /> MEET UP
                </Button>
              </div>
              <h3>QUICK TRANSMISSION</h3>
              <div className="quick-actions compact">
                {["I'm outside.", "On my way.", "Where are you?"].map((t) => (
                  <Button
                    variant="ghost"
                    key={t}
                    onClick={() => notify(`SENT TO ${selected.name.toUpperCase()} · ${t}`)}
                  >
                    {t}
                    <Send size={13} />
                  </Button>
                ))}
              </div>
            </>
          )}
          {modal === "create" && (
            <>
              <h2>NEW MISSION</h2>
              <form
                className="mission-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  onCreate(new FormData(e.currentTarget));
                }}
              >
                <label>
                  MISSION TITLE
                  <input required name="title" placeholder="Give tonight a name" maxLength={60} />
                </label>
                <label>
                  THE PLAN
                  <textarea required name="description" placeholder="What are we getting into?" />
                </label>
                <div className="form-grid">
                  <label>
                    WHEN
                    <input required type="datetime-local" name="date" />
                  </label>
                  <label>
                    MISSION TYPE
                    <select name="type">
                      <option>MAIN MISSION</option>
                      <option>SIDE MISSION</option>
                    </select>
                  </label>
                </div>
                <label>
                  MEETUP SPOT
                  <input required name="location" placeholder="The usual spot, or somewhere new" />
                </label>
                <label>
                  WANTED LEVEL
                  <select name="stars">
                    {[
                      "Quick coffee",
                      "Casual hangout",
                      "Night out",
                      "Spontaneous adventure",
                      "Crazy road trip",
                      "Absolute chaos",
                    ].map((t, i) => (
                      <option value={i + 1} key={t}>
                        {"★".repeat(i + 1)} — {t}
                      </option>
                    ))}
                  </select>
                </label>
                <span className="form-crew">
                  INVITING <span>MOHAMAD · KARIM · SARAH · JAD</span>
                </span>
                <Button type="submit">
                  <Target size={17} /> SEND MISSION INVITE
                </Button>
              </form>
            </>
          )}
          {modal === "invite" && (
            <>
              <div className="modal-symbol">
                <Users size={35} />
              </div>
              <h2>Invite a Friend</h2>
              <div className="invite-code">
                DAYONES-04 <LockKeyhole size={18} />
              </div>
              <Button
                onClick={() => {
                  if (!navigator.clipboard) {
                    notify("COPY UNAVAILABLE");
                    return;
                  }
                  navigator.clipboard.writeText("DAYONES-04").then(
                    () => notify("CREW CODE COPIED"),
                    () => notify("COPY UNAVAILABLE"),
                  );
                }}
              >
                <Copy size={16} /> COPY CREW CODE
              </Button>
              <small className="prototype-note">Invitation preview · Not connected yet</small>
            </>
          )}
          {modal === "notifications" && (
            <>
              <h2>Notifications</h2>
              {[
                [Target, "NEW MISSION AVAILABLE", "Late Night Manoushe Run · Tonight, 11:30 PM"],
                [Link2, "CREW MEMBER IN RANGE", "Sarah is 85 m away"],
                [Heart, "KARIM WILL APPRECIATE THIS", "Pick up his usual order"],
                [Trophy, "AWARD UNLOCKED", "7 days strong · Keep the streak alive"],
              ].map(([Icon, title, desc], i) => (
                <Button
                  variant="ghost"
                  className="notification-row"
                  key={title}
                  onClick={() => {
                    onOpenNotification(i);
                  }}
                >
                  <Icon size={21} />
                  <span>
                    <strong>{title}</strong>
                    <small>{desc}</small>
                  </span>
                  <ChevronRight size={15} />
                </Button>
              ))}
            </>
          )}
          {modal === "favor" && (
            <>
              <div className="modal-symbol">
                <Coffee size={35} />
              </div>
              <span className="eyebrow">OPTIONAL OBJECTIVE</span>
              <h2>
                PICK UP HIS
                <br />
                USUAL ORDER
              </h2>
              <p className="favor-heart">
                <Heart size={15} fill="currentColor" /> Karim will appreciate this
              </p>
              <p>Bring him his favorite iced coffee before meeting the crew.</p>
              <div className="favor-reward">
                <Heart size={18} /> +5 RELATIONSHIP <span>+50 XP</span>
              </div>
              <Button
                onClick={() => {
                  notify("RELATIONSHIP INCREASED · Karim +5");
                  onClose();
                }}
              >
                {" "}
                <Check size={17} /> FAVOR COMPLETED
              </Button>
            </>
          )}
          {modal === "auth" && (
            <>
              <div className="modal-symbol">
                <Shield size={35} />
              </div>
              <h2>Sign in</h2>
              <form
                className="mission-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  onSignIn();
                }}
              >
                <label>
                  EMAIL
                  <input type="email" required placeholder="you@example.com" />
                </label>
                <label>
                  PASSWORD
                  <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="Your private session"
                  />
                </label>
                <Button type="submit">
                  ENTER THE CREW <ChevronRight size={17} />
                </Button>
              </form>
              <small className="prototype-note">Sign-in preview · No account is created</small>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
