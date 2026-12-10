import { useCallback, useEffect, useState } from "react";
import { Copy, Crown, Plus, Save, Shield, UserMinus, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Portrait, SectionTitle } from "./CrewUI";
import { ListSkeleton } from "./Skeletons";
import { supabase } from "./supabase";
import styles from "./Admin.module.css";

const expiry = new Intl.DateTimeFormat("en-LB", { month: "short", day: "numeric" });
const adminErrors = {
  LAST_ADMIN: "KEEP ONE ADMIN · Make someone else admin first",
  NOT_ADMIN: "ADMINS ONLY",
  BAD_NAME: "NAME · 1 to 32 characters",
};

// The crew admin page: crew name, members, invite codes and quick phrases.
// Only admins see it; the database functions check again (07-radio-admin.sql).
export default function AdminScreen({ crew, members, userId, notify, onChanged }) {
  const [invites, setInvites] = useState(null);
  const [removing, setRemoving] = useState(null);

  const loadInvites = useCallback(async () => {
    const { data } = await supabase
      .from("invites")
      .select("code, expires_at")
      .is("used_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("expires_at");
    setInvites(data ?? []);
  }, []);
  useEffect(() => {
    loadInvites();
  }, [loadInvites]);

  // Runs an admin function, then reloads what it changed.
  async function run(name, args, done) {
    const { error } = await supabase.rpc(name, args);
    if (error) {
      const code = Object.keys(adminErrors).find((key) => error.message?.includes(key));
      return notify(adminErrors[code] ?? "NOT SAVED · Check your connection");
    }
    notify(done, "star");
    onChanged();
    loadInvites();
  }

  async function copy(code) {
    await navigator.clipboard?.writeText(code).catch(() => {});
    notify(`CREW CODE COPIED · ${code}`);
  }

  if (!crew) return <ListSkeleton label="Loading crew settings" />;

  return (
    <div className={styles.admin}>
      <section>
        <SectionTitle icon={Shield} title="Crew" />
        <form
          className={styles.inline}
          onSubmit={(event) => {
            event.preventDefault();
            const name = new FormData(event.currentTarget).get("name");
            run("admin_rename_crew", { p_name: name }, `CREW RENAMED · ${name}`);
          }}
        >
          <label>
            Crew name
            <input name="name" defaultValue={crew.name} maxLength={32} required />
          </label>
          <Button type="submit">
            <Save size={16} aria-hidden="true" /> Save
          </Button>
        </form>
      </section>

      <section>
        <SectionTitle title="Members">
          <span>{members.length} / 6</span>
        </SectionTitle>
        <ul className={styles.list}>
          {members.map(({ userId: id, name, role }) => {
            const admin = role === "Crew admin";
            return (
              <li key={id}>
                <Portrait name={name} />
                <span className={styles.who}>
                  <strong>{name}</strong>
                  {id === userId ? "You · " : ""}
                  {role}
                </span>
                <Button
                  variant="ghost"
                  onClick={() =>
                    run(
                      "admin_set_admin",
                      { p_user: id, p_admin: !admin },
                      admin ? `${name} IS NO LONGER ADMIN` : `${name} IS NOW ADMIN`,
                    )
                  }
                >
                  <Crown size={15} aria-hidden="true" /> {admin ? "Remove admin" : "Make admin"}
                </Button>
                {id !== userId && (
                  <Button
                    variant="ghost"
                    className={styles.danger}
                    onClick={() => {
                      // Two taps, so nobody is removed by accident.
                      if (removing !== id) return setRemoving(id);
                      setRemoving(null);
                      run("admin_remove_member", { p_user: id }, `${name} REMOVED FROM THE CREW`);
                    }}
                  >
                    <UserMinus size={15} aria-hidden="true" />{" "}
                    {removing === id ? "Tap again to remove" : "Remove"}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section>
        <SectionTitle title="Invite codes">
          <Button
            variant="ghost"
            disabled={members.length >= 6}
            onClick={async () => {
              const { data, error } = await supabase.rpc("create_invite");
              if (error) return notify("INVITE FAILED · Try again");
              loadInvites();
              copy(data);
            }}
          >
            <Plus size={15} aria-hidden="true" /> New code
          </Button>
        </SectionTitle>
        {invites === null && <ListSkeleton rows={2} label="Loading invite codes" />}
        {invites?.length === 0 && <p className={styles.note}>No open invite codes.</p>}
        <ul className={styles.list}>
          {invites?.map(({ code, expires_at }) => (
            <li key={code}>
              <strong className={styles.code}>{code}</strong>
              <span className={styles.who}>Expires {expiry.format(new Date(expires_at))}</span>
              <Button variant="ghost" aria-label={`Copy ${code}`} onClick={() => copy(code)}>
                <Copy size={15} aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                className={styles.danger}
                onClick={() =>
                  run("admin_revoke_invite", { p_code: code }, `CODE REVOKED · ${code}`)
                }
              >
                <X size={15} aria-hidden="true" /> Revoke
              </Button>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <SectionTitle title="Quick transmissions" />
        <form
          className={styles.stack}
          onSubmit={(event) => {
            event.preventDefault();
            const lines = new FormData(event.currentTarget).get("phrases").split("\n");
            run("admin_set_phrases", { p_phrases: lines }, "QUICK TRANSMISSIONS SAVED");
          }}
        >
          <label>
            One per line, up to 8. They show on the Radio and on profiles.
            <textarea
              name="phrases"
              rows={6}
              defaultValue={crew.quick_phrases.join("\n")}
              key={crew.quick_phrases.join()}
            />
          </label>
          <Button type="submit">
            <Save size={16} aria-hidden="true" /> Save phrases
          </Button>
        </form>
      </section>
    </div>
  );
}
