import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { guardAgainstTranslators } from "./translateGuard";
import "./styles/tokens.css";
import "./styles/app.css";
import "./styles/motion.css";
import "./styles/landing.css";

guardAgainstTranslators();

const root = document.getElementById("root");
if (!root) throw new Error("Root element #root not found.");
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
