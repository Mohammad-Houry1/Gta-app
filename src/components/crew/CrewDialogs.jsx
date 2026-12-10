import { useRef } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Camera, ChevronRight, Coffee, LogOut, MessageCircle, Send, Target, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import CrewAccount from "./CrewAccount";
import CrewInvite from "./CrewInvite";
import MissionForm from "./MissionForm";
import MeetUp from "./MeetUp";
import { RelationshipHeart } from "./CrewSymbols";
import { relationshipTier, playerLevel } from "./data";
import { Portrait } from "./CrewUI";
import { FavorForm } from "./Favors";
import { ListSkeleton } from "./Skeletons";

const titles = {
  profile: "Crew profile",
  create: "New mission",
  invite: "Invite a friend",
  notifications: "Notifications",
  offerFavor: "Optional objective",
  auth: "Crew account",
};

export default function CrewDialogs({
  modal,
  selected,
  rankName,
  missionAlerts,
  alertsLoading,
  meetSpot,
  notify,
  onClose,
  onCreate,
  members,
  onSignIn,
  recovering,
  onSignOut,
  onOpenNotification,
  onStartFavor,
  onOfferFavor,
  onPhoto,
  onRadio,
  quickPhrases,
}) {
  const photoInput = useRef(null);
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
                <Portrait person={selected.id} name={selected.name} className="profile-portrait" />
                <div>
                  <span className="eyebrow">{selected.role}</span>
                  <h2>{selected.name}</h2>
                  <p>
                    {selected.status} · {selected.distance}
                  </p>
                </div>
              </div>
              {selected.relationship !== null && (
                <div className="profile-meter">
                  <span>
                    <RelationshipHeart size={20} score={selected.relationship} />
                    {relationshipTier(selected.relationship).label} (
                    {relationshipTier(selected.relationship).level}/4){" "}
                    <strong>{selected.relationship}%</strong>
                  </span>
                  <progress aria-label="Relationship" max="100" value={selected.relationship} />
                </div>
              )}
              <div className="profile-facts">
                <span>
                  LEVEL {playerLevel(selected.xp).level}
                  <strong>{selected.xp.toLocaleString()} XP</strong>
                </span>
                <span>
                  CREW RANK<strong>{rankName.toUpperCase()}</strong>
                </span>
              </div>
              {selected.id === 0 ? (
                <>
                  <input
                    ref={photoInput}
                    type="file"
                    accept="image/*"
                    hidden
                    aria-label="Choose a photo"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      if (file) onPhoto(file);
                    }}
                  />
                  <Button variant="outline" onClick={() => photoInput.current.click()}>
                    <Camera size={17} aria-hidden="true" /> Change photo
                  </Button>
                  <Button variant="outline" onClick={onSignOut}>
                    <LogOut size={17} aria-hidden="true" /> Sign out
                  </Button>
                </>
              ) : (
                <>
                  <MeetUp
                    you={members[0]}
                    friend={selected}
                    onCheckIn={() => onRadio("checkin", selected)}
                    onMeetUp={() => {
                      onRadio("meetup", selected);
                      onClose();
                    }}
                  />
                  <Button variant="outline" onClick={() => onRadio("open", selected)}>
                    <MessageCircle size={17} aria-hidden="true" /> Message {selected.name}
                  </Button>
                  <Button variant="outline" onClick={onStartFavor}>
                    <Coffee size={17} aria-hidden="true" /> Do {selected.name} a favor
                  </Button>
                  <h3>QUICK TRANSMISSION</h3>
                  <div className="quick-actions compact">
                    {quickPhrases.slice(0, 3).map((t) => (
                      <Button variant="ghost" key={t} onClick={() => onRadio("text", selected, t)}>
                        {t}
                        <Send size={13} />
                      </Button>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
          {modal === "create" && (
            <MissionForm members={members} onCreate={onCreate} spot={meetSpot} />
          )}
          {modal === "invite" && <CrewInvite notify={notify} />}
          {modal === "notifications" && (
            <>
              <h2>Notifications</h2>
              {alertsLoading && <ListSkeleton label="Loading notifications" />}
              {!alertsLoading && missionAlerts.length === 0 && (
                <p>Nothing new. Missions you haven't answered show here.</p>
              )}
              {missionAlerts.map((desc) => (
                <Button
                  variant="ghost"
                  className="notification-row"
                  key={desc}
                  onClick={onOpenNotification}
                >
                  <Target size={21} />
                  <span>
                    <strong>NEW MISSION AVAILABLE</strong>
                    <small>{desc}</small>
                  </span>
                  <ChevronRight size={15} />
                </Button>
              ))}
            </>
          )}
          {modal === "offerFavor" && <FavorForm friend={selected} onOffer={onOfferFavor} />}
          {modal === "auth" && (
            <CrewAccount
              onEnter={onSignIn}
              notify={notify}
              initialMode={recovering ? "reset" : "signIn"}
            />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
