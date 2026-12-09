import { useState } from "react";
import { ChevronRight, Shield } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { crew } from "./data";
import PasswordInput from "./PasswordInput";
import { profileName, supabase } from "./supabase";
import styles from "./CrewAccount.module.css";

const submitLabels = {
  signIn: "Sign in",
  register: "Join crew",
  forgot: "Send reset link",
  reset: "Save new password",
};

// Modes: signIn, register, forgot (ask for a reset link), reset (set a new password
// after opening that link).
export default function CrewAccount({ onEnter, notify, initialMode = "signIn" }) {
  const [mode, setMode] = useState(initialMode);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const registering = mode === "register";
  const needsEmail = mode !== "reset";
  const needsPassword = mode !== "forgot";
  const confirmsPassword = registering || mode === "reset";

  function selectMode(next) {
    setError("");
    setNotice("");
    setMode(next);
  }

  function emailSent(message) {
    setNotice(message);
    notify("CHECK YOUR EMAIL · Tap the link we sent you");
  }

  async function submit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const email = fields.get("email")?.trim();
    const password = fields.get("password");
    setError("");
    setNotice("");
    if (!supabase) return setError("The crew server isn't connected yet. Use the demo profile.");
    if (confirmsPassword && password !== fields.get("confirmation")) {
      return setError("The passwords need to match.");
    }

    setBusy(true);
    const message = await run(fields, email, password);
    setBusy(false);
    if (message) setError(message);
  }

  // Returns an error message, or nothing when the step worked.
  async function run(fields, email, password) {
    const redirectTo = window.location.origin;

    if (mode === "forgot") {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
      if (error) return error.message;
      selectMode("signIn");
      emailSent(`If ${email} has an account, a reset link is on its way.`);
      return;
    }

    if (mode === "reset") {
      const { data, error } = await supabase.auth.updateUser({ password });
      if (error) return error.message;
      notify("PASSWORD UPDATED");
      onEnter(await profileName(data.user.id));
      return;
    }

    if (registering) {
      const name = fields.get("name").trim().slice(0, 32);
      const invite = fields.get("invite").trim().toUpperCase();
      if (!name) return "Enter a nickname.";
      const [{ data: nameFree }, { data: inviteValid }] = await Promise.all([
        supabase.rpc("name_is_free", { display_name: name }),
        supabase.rpc("invite_is_valid", { invite_code: invite }),
      ]);
      if (!nameFree) return `"${name}" is taken. Pick another nickname.`;
      if (!inviteValid) return "That invite code is wrong, used or expired, or the crew is full.";
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { name, invite_code: invite },
          // The confirmation link opens the app, which then signs in from the link.
          emailRedirectTo: redirectTo,
        },
      });
      if (error) return error.message;
      if (!data.session) {
        selectMode("signIn");
        emailSent(`Check ${email} and tap the confirmation link, then sign in.`);
        return;
      }
      onEnter(name);
      return;
    }

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      return error.code === "email_not_confirmed"
        ? "Confirm your email first: tap the link we sent you."
        : "Wrong email or password.";
    }
    onEnter((await profileName(data.user.id)) || email.split("@")[0]);
  }

  return (
    <section className={styles.account} aria-label="Crew account">
      <div className={styles.heading}>
        <Shield size={24} aria-hidden="true" />
        <div>
          <h2>{mode === "reset" ? "New password" : "Private crew"}</h2>
          <p>
            {mode === "forgot"
              ? "We'll email you a link to set a new password."
              : mode === "reset"
                ? "Choose a new password for your crew account."
                : "Sign in with your crew account."}
          </p>
        </div>
      </div>
      {(mode === "signIn" || registering) && (
        <div className={styles.modes} role="group" aria-label="Account action">
          <Button variant="ghost" aria-pressed={!registering} onClick={() => selectMode("signIn")}>
            Sign in
          </Button>
          <Button variant="ghost" aria-pressed={registering} onClick={() => selectMode("register")}>
            Register
          </Button>
        </div>
      )}
      <form key={mode} className={styles.form} onSubmit={submit} autoComplete="off">
        {registering && (
          <label>
            Nickname
            <input name="name" required maxLength={32} placeholder="Unique in the crew" />
          </label>
        )}
        {needsEmail && (
          <label>
            Email
            <input name="email" type="email" required placeholder="crew@example.com" />
          </label>
        )}
        {needsPassword && (
          <label>
            {confirmsPassword ? "New password" : "Password"}
            <PasswordInput
              name="password"
              required
              minLength={8}
              autoComplete={confirmsPassword ? "new-password" : "current-password"}
            />
          </label>
        )}
        {confirmsPassword && (
          <label>
            Confirm password
            <PasswordInput name="confirmation" required minLength={8} autoComplete="new-password" />
          </label>
        )}
        {registering && (
          <label>
            Crew invite code
            <input name="invite" required maxLength={24} autoCapitalize="characters" />
          </label>
        )}
        {notice && (
          <p aria-live="polite" className={styles.notice}>
            {notice}
          </p>
        )}
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        <Button type="submit" disabled={busy}>
          {submitLabels[mode]}
          <ChevronRight size={17} aria-hidden="true" />
        </Button>
      </form>
      {mode === "signIn" && (
        <div className={styles.links}>
          <Button variant="ghost" onClick={() => selectMode("forgot")}>
            Forgot password?
          </Button>
          <Button variant="ghost" onClick={() => onEnter(crew[0].name)}>
            Use demo profile
          </Button>
        </div>
      )}
      {mode === "forgot" && (
        <Button className={styles.links} variant="ghost" onClick={() => selectMode("signIn")}>
          Back to sign in
        </Button>
      )}
    </section>
  );
}
