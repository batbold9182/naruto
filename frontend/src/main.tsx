import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { startGame } from "./services";
import "./style.css";

// Socket, input and webcam start outside React; React only renders the store.
startGame();

// Dev builds only: Shift+number casts, window.dev, … (frontend/src/dev). Left out of production builds.
if (import.meta.env.DEV) void import("./dev").then((m) => m.installDevTools());

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
