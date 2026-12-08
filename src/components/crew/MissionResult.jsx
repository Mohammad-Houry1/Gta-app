import * as Dialog from "@radix-ui/react-dialog";
import { ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/Button";

const resultDetails = {
  accepted: "You're in. The crew is counting on you.",
  passed: "+250 crew XP",
  failed: "The mission was canceled.",
};

export default function MissionResult({ result, onClose }) {
  return (
    <Dialog.Root
      open={Boolean(result)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className={`result-screen ${result}`}>
          <div className="result-lines" aria-hidden="true" />
          <Dialog.Title asChild>
            <h2>
              Mission <span>{result}</span>
            </h2>
          </Dialog.Title>
          <Dialog.Description>{resultDetails[result]}</Dialog.Description>
          <Dialog.Close asChild>
            <Button variant="outline">
              Continue <ChevronRight size={16} aria-hidden="true" />
            </Button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
