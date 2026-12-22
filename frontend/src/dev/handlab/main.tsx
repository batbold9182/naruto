// Hand Lab: stage 0 of hand tracking (see model/README.md). A dev-only page, separate from the game.
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HandLab } from "./HandLab";
import "./handlab.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <HandLab />
  </StrictMode>,
);
