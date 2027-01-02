import "./polyfills/map-upsert";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { RouterProvider } from "@tanstack/react-router";
import ReactDOM from "react-dom/client";
import { getRouter } from "./router";
import "./index.css";
import { getAdConfig } from "./lib/config/ads";

const rootElement = document.getElementById("app");
if (!rootElement) throw new Error("Root element not found");

// Local-only mode: disable all oRPC calls to avoid 405 errors
if (typeof window !== "undefined") {
	(window as unknown as Record<string, unknown>).__LOCAL_ONLY__ = true;
}

// Load centralized ad config on app start
getAdConfig().then((config) => {
	const win = window as unknown as { __ADS_ENABLED__?: boolean };
	win.__ADS_ENABLED__ = config.enabled;
	console.log(`[ads] config loaded: enabled=${config.enabled}`);
}).catch((err) => {
	console.warn("[ads] failed to load config:", err);
});

const router = await getRouter();

const root = ReactDOM.createRoot(rootElement);
// 路由级兜底组件（LoadingScreen / ErrorScreen / NotFoundScreen）渲染在根路由 RootComponent 之外，
// 原先不受 RootComponent 里的 I18nProvider 覆盖：首屏加载超过 defaultPendingMs(1s) 时，
// LoadingScreen 的 <Trans> 读到 null 的 lingui 上下文 → 首屏崩溃白屏（IndexGuard 实测 R-RUN-003/R-RUN-006 偶发 P0）。
// 因此把 I18nProvider 提到最外层，包住整个 RouterProvider。
root.render(
	<I18nProvider i18n={i18n}>
		<RouterProvider router={router} />
	</I18nProvider>,
);
