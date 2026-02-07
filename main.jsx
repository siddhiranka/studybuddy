import React from "react";
import ReactDOM from "react-dom/client";
import { TamboProvider } from "@tambo-ai/react";
import App from "./App";
import "./index.css";
import { tamboComponents, tamboTools } from "./tambo";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <TamboProvider
      apiKey={import.meta.env.VITE_TAMBO_API_KEY}
      components={tamboComponents}
      tools={tamboTools}
    >
      <App />
    </TamboProvider>
  </React.StrictMode>
);