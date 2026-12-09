import { useState } from "react";
import { Copy, LockKeyhole, Users } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { supabase } from "./supabase";

export default function CrewInvite({ signedIn, notify, onOpenAccount }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  async function create() {
    setBusy(true);
    const { data, error } = await supabase.rpc("create_invite");
    setBusy(false);
    if (error) notify("INVITE FAILED · Try again");
    else setCode(data);
  }

  function copy() {
    if (!navigator.clipboard) return notify("COPY UNAVAILABLE");
    navigator.clipboard.writeText(code).then(
      () => notify("CREW CODE COPIED"),
      () => notify("COPY UNAVAILABLE"),
    );
  }

  return (
    <>
      <div className="modal-symbol">
        <Users size={35} />
      </div>
      <h2>Invite a Friend</h2>
      {!signedIn ? (
        <Button onClick={onOpenAccount}>Sign in to invite</Button>
      ) : code ? (
        <>
          <div className="invite-code">
            {code} <LockKeyhole size={18} />
          </div>
          <Button onClick={copy}>
            <Copy size={16} /> COPY CREW CODE
          </Button>
          <small className="prototype-note">Works once · Expires in 7 days</small>
        </>
      ) : (
        <Button disabled={busy} onClick={create}>
          CREATE INVITE CODE
        </Button>
      )}
    </>
  );
}
