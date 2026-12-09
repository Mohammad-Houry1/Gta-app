import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import CrewApp from "./components/crew/CrewApp";
import "./styles.css";

// Lets the home-screen app open with bad or no signal (see public/sw.js).
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js"));
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <CrewApp />
  </StrictMode>,
);
