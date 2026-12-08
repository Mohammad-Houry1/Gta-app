import { Button } from "@/components/ui/Button";
import { crew } from "./data";

export function Portrait({ person = 0, className = "" }) {
  const name = crew[person].name;
  return (
    <span className={`portrait portrait-${person} ${className}`} aria-hidden="true">
      {name[0]}
    </span>
  );
}

export function SectionTitle({ icon: Icon, title, children }) {
  return (
    <div className="section-title">
      <h2>
        {Icon && <Icon size={17} aria-hidden="true" />}
        {title}
      </h2>
      {children}
    </div>
  );
}

export function Toggle({ checked, onChange, label }) {
  return (
    <Button
      variant="ghost"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`crew-toggle ${checked ? "is-on" : ""}`}
    >
      <span />
    </Button>
  );
}
