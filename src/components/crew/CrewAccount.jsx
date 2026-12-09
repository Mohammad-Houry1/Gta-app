import { useState } from "react";
import { ChevronRight, Shield } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { crew, demoInviteCode } from "./data";
import styles from "./CrewAccount.module.css";

export default function CrewAccount({ onEnter }) {
  const [mode, setMode] = useState("signIn");
  const [error, setError] = useState("");
  const registering = mode === "register";

  function selectMode(next) {
    setError("");
    setMode(next);
  }

  function submit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const name = registering
      ? fields.get("name").trim()
      : fields
          .get("email")
          .split("@")[0]
          .replace(/[._+-]+/g, " ")
          .trim();

    if (registering && !name) {
      setError("Enter a display name.");
      return;
    }
    if (registering && fields.get("invite").trim().toUpperCase() !== demoInviteCode) {
      setError("Enter the crew invite code shown below.");
      return;
    }
    if (registering && fields.get("password") !== fields.get("confirmation")) {
      setError("The passwords need to match.");
      return;
    }
    onEnter(name.slice(0, 32) || crew[0].name);
  }

  return (
    <section className={styles.account} aria-label="Account preview">
      <div className={styles.heading}>
        <Shield size={24} aria-hidden="true" />
        <div>
          <h2>Private crew</h2>
          <p>Account preview. Use test details.</p>
        </div>
      </div>
      <div className={styles.modes} role="group" aria-label="Account action">
        <Button variant="ghost" aria-pressed={!registering} onClick={() => selectMode("signIn")}>
          Sign in
        </Button>
        <Button variant="ghost" aria-pressed={registering} onClick={() => selectMode("register")}>
          Register
        </Button>
      </div>
      <form key={mode} className={styles.form} onSubmit={submit} autoComplete="off">
        {registering && (
          <label>
            Display name
            <input name="name" required maxLength={32} placeholder="Your crew name" />
          </label>
        )}
        <label>
          Email
          <input name="email" type="email" required placeholder="crew@example.com" />
        </label>
        <label>
          {registering ? "Create test password" : "Test password"}
          <input
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
          />
        </label>
        {registering && (
          <>
            <label>
              Confirm test password
              <input
                name="confirmation"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
              />
            </label>
            <label>
              Crew invite code
              <input name="invite" required maxLength={24} autoCapitalize="characters" />
            </label>
            <small className={styles.hint}>Demo invite code {demoInviteCode}</small>
          </>
        )}
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        <Button type="submit">
          {registering ? "Create demo profile" : "Sign in to preview"}
          <ChevronRight size={17} aria-hidden="true" />
        </Button>
      </form>
      {!registering && (
        <Button className={styles.demoButton} variant="ghost" onClick={() => onEnter(crew[0].name)}>
          Use demo profile
        </Button>
      )}
    </section>
  );
}
