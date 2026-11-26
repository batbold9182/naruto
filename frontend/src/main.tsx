import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { startGame } from "./services";
import "./style.css";

// Socket, input and webcam start outside React; React only renders the store.
startGame();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
