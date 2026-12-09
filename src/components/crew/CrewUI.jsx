import { useContext } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { crew, PhotoContext } from "./data";

export function Portrait({ person = 0, name = crew[person].name, className = "" }) {
  const photo = useContext(PhotoContext)[name];
  return (
    <span className={`portrait portrait-${person} ${className}`} aria-hidden="true">
      {photo ? <img src={photo} alt="" className="portrait-photo" /> : name[0]}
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

// Game-style option cycler: "Value  1 / 3  ‹ ›".
export function Picker({ label, options, value, onChange }) {
  const index = options.indexOf(value);
  const step = (by) => onChange(options[(index + by + options.length) % options.length]);
  return (
    <span className="crew-picker" role="group" aria-label={label}>
      <span aria-live="polite">{value}</span>
      <span className="crew-picker-count">
        {index + 1} / {options.length}
      </span>
      <Button variant="ghost" size="icon" aria-label={`Previous ${label}`} onClick={() => step(-1)}>
        <ChevronLeft size={18} aria-hidden="true" />
      </Button>
      <Button variant="ghost" size="icon" aria-label={`Next ${label}`} onClick={() => step(1)}>
        <ChevronRight size={18} aria-hidden="true" />
      </Button>
    </span>
  );
}
