import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import App from "./App";
import "./index.css";
import { installRankUid } from "@/lib/rankUid";
installRankUid();

/* 游戏 SPA 入口(大厅 /hlgx/hua /hlgx/rank) */
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
