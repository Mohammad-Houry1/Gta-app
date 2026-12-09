import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { RelationshipChange } from "./CrewSymbols";
import styles from "./MissionResult.module.css";

const failedDetail = "The crew didn't confirm it. No XP this time.";

// Counts the reward up from zero, like the game's end-of-mission tally.
function useCountUp(target, active) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!active) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setValue(target);
      return;
    }
    let frame;
    const start = performance.now() + 500;
    const tick = (now) => {
      const progress = Math.min(Math.max((now - start) / 900, 0), 1);
      setValue(Math.round(target * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, active]);
  return value;
}

// The full-screen end of a shared mission, shown to everyone who was there once
// the crew's votes settle it. `result` is { kind: "passed" | "failed", title, xp,
// hearts: [{ name, amount }] }, or null when closed.
export default function MissionResult({ result, onClose }) {
  const kind = result?.kind;
  const xp = useCountUp(result?.xp ?? 0, kind === "passed");
  return (
    <Dialog.Root
      open={Boolean(result)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Content className={styles.result} data-result={kind}>
          <div className={styles.flash} aria-hidden="true" />
          <div className={styles.band}>
            <Dialog.Title className={styles.title}>
              Mission <span>{kind}</span>
            </Dialog.Title>
            <Dialog.Description className={styles.detail}>
              {kind === "passed" ? (
                <>
                  <span className={styles.xp}>+{xp}</span> XP
                </>
              ) : (
                failedDetail
              )}
            </Dialog.Description>
            {result?.title && <p className={styles.mission}>{result.title}</p>}
            {kind === "passed" &&
              result.hearts?.map(({ name, amount }) => (
                <p key={name} className={styles.heart}>
                  <RelationshipChange size={17} /> {name} {amount > 0 ? `+${amount}` : amount}{" "}
                  relationship
                </p>
              ))}
          </div>
          <Dialog.Close asChild>
            <Button variant="ghost" className={styles.continue}>
              Continue <ChevronRight size={16} aria-hidden="true" />
            </Button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
