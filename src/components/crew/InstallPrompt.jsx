import { useEffect, useState } from "react";
import { Share, Smartphone, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import styles from "./InstallPrompt.module.css";

// iPhone has no install button for web apps, so it gets the taps instead.
// ponytail: other Android browsers get no card; they have their own menu item.
const iPhone =
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

const installed = () =>
  window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true;

export default function InstallPrompt() {
  const [offer, setOffer] = useState(null);
  const [hidden, setHidden] = useState(installed);

  useEffect(() => {
    function keepOffer(event) {
      event.preventDefault();
      setOffer(event);
    }
    function hide() {
      setHidden(true);
    }
    window.addEventListener("beforeinstallprompt", keepOffer);
    window.addEventListener("appinstalled", hide);
    return () => {
      window.removeEventListener("beforeinstallprompt", keepOffer);
      window.removeEventListener("appinstalled", hide);
    };
  }, []);

  async function install() {
    offer.prompt();
    const { outcome } = await offer.userChoice;
    setOffer(null);
    if (outcome === "accepted") setHidden(true);
  }

  if (hidden || (!offer && !iPhone)) return null;

  return (
    <section className={styles.card} aria-label="Add to Home Screen">
      <span className={styles.badge}>
        <Smartphone size={20} aria-hidden="true" />
      </span>
      <div className={styles.text}>
        <strong>Add to Home Screen</strong>
        {offer ? (
          <span>Opens full screen like a real app, even with bad signal.</span>
        ) : (
          <span>
            In Safari tap <Share size={14} aria-hidden="true" /> Share (under ••• on newer iPhones),
            then Add to Home Screen.
          </span>
        )}
      </div>
      {offer && (
        <Button className={styles.install} onClick={install}>
          Install
        </Button>
      )}
      <Button variant="ghost" size="icon" aria-label="Not now" onClick={() => setHidden(true)}>
        <X size={18} aria-hidden="true" />
      </Button>
    </section>
  );
}
