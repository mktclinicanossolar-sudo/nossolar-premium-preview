import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import FormsApp from "./FormsApp";
import "./forms.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <FormsApp />
  </StrictMode>,
);
