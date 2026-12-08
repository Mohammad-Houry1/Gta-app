import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import CrewApp from "./components/crew/CrewApp";
import "./styles.css";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <CrewApp />
  </StrictMode>,
);
