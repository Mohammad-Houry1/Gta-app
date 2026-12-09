import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import styles from "./MissionResult.module.css";

const resultDetails = {
  accepted: "You're in. The crew is counting on you.",
  failed: "The mission was canceled.",
};
const passedXp = 250;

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

export default function MissionResult({ result, onClose }) {
  const xp = useCountUp(passedXp, result === "passed");
  return (
    <Dialog.Root
      open={Boolean(result)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Content className={styles.result} data-result={result}>
          <div className={styles.flash} aria-hidden="true" />
          <div className={styles.band}>
            <Dialog.Title className={styles.title}>
              Mission <span>{result}</span>
            </Dialog.Title>
            <Dialog.Description className={styles.detail}>
              {result === "passed" ? (
                <>
                  <span className={styles.xp}>+{xp}</span> CREW XP
                </>
              ) : (
                resultDetails[result]
              )}
            </Dialog.Description>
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
