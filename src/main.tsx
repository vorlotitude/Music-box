import React from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import { ThemeProvider } from "styled-components";
import { App } from "./App";
import { FloatingSoundboard } from "./pages/FloatingSoundboard";
import { GlobalStyle, theme } from "./theme";
import { AppProvider } from "./state/AppProvider";
import "./index.css";
import "./styles/fonts.css";

// The main-process floating soundboard loads the same bundle with ?floating=1.
// It renders a light standalone UI (no second GameController / GSI listener).
const floating =
  new URLSearchParams(window.location.search).get("floating") === "1" ||
  window.location.hash.includes("floating");

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ThemeProvider theme={theme}>
      <GlobalStyle />
      {floating ? (
        <FloatingSoundboard />
      ) : (
        /* HashRouter: the app is loaded from file:// in the packaged Electron
           build, where BrowserRouter cannot resolve the pathname and the
           <Routes> render blank. Hash routing works identically in dev (vite)
           and in packaged file:// mode. */
        <HashRouter>
          <AppProvider>
            <App />
          </AppProvider>
        </HashRouter>
      )}
    </ThemeProvider>
  </React.StrictMode>,
);