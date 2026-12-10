// cspell:ignore Monkee
import CrewAccount from "./CrewAccount";
import styles from "./SignInScreen.module.css";

// Shown until you sign in: the account form, or a loader while the saved
// session is restored.
export default function SignInScreen({ checking, onEnter, notify }) {
  return (
    <main className={styles.screen}>
      <h1 className={styles.brand}>
        <img
          className={styles.logo}
          src="/monkee-logo.webp"
          alt="Monkee"
          width="1600"
          height="555"
        />
      </h1>
      <div className={styles.card}>
        {checking ? (
          <p role="status">Connecting to your crew…</p>
        ) : (
          <CrewAccount onEnter={onEnter} notify={notify} />
        )}
      </div>
    </main>
  );
}
