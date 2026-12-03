import handler from "vinext/server/fetch-handler";
import { runWithConnectorBinding } from "../lib/connector-context";
import type { ConnectorBinding } from "../lib/connector-contract.mjs";
import {sendTaskReminders} from "../lib/telegram-reminders";
import {syncAllVerifiedMoves} from "../lib/skem-integration";

const standalonePages = new Set(["/login", "/change-password", "/reset-password", "/about", "/privacy", "/terms"]);

function pageContentSecurityPolicy(nonce: string) {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${import.meta.env.DEV ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob:",
    `connect-src 'self'${import.meta.env.DEV ? " ws: wss:" : ""}`,
    "worker-src 'self'",
    "frame-src 'self' https://drive.google.com",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

const worker = {
  async scheduled(event: ScheduledController, env: Cloudflare.Env) {
    if (!env.DB) return;
    const now = Date.now();
    if(event.cron==="0 20 * * *")await env.DB.batch([
      env.DB.prepare("DELETE FROM auth_sessions WHERE expires_at<=?").bind(now),
      env.DB.prepare("DELETE FROM auth_limits WHERE reset_at<=?").bind(now),
      env.DB.prepare("DELETE FROM password_resets WHERE expires_at<=?").bind(now),
      env.DB.prepare("DELETE FROM storage_reservations WHERE expires_at<=?").bind(now),
      env.DB.prepare("DELETE FROM telegram_links WHERE expires_at<=?").bind(now),
      env.DB.prepare("DELETE FROM telegram_deliveries WHERE due<?").bind(now-30*24*60*60*1000),
    ]);
    await sendTaskReminders(env,now);
    await syncAllVerifiedMoves(env,now).catch(()=>console.error("SKEM sync scan failed"));
  },
  async fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext<{ CONNECTORS?: ConnectorBinding }>) {
    let binding = ctx.props?.CONNECTORS;
    // Local preview emulates the same request-scoped capability. This branch and
    // the auxiliary service binding are absent from production builds.
    if (import.meta.env.DEV && !binding && env.CONNECTORS) {
      const preview = env.CONNECTORS;
      const expiresAt = Date.now() + 60_000;
      binding = {
        async getContext() {
          if (Date.now() >= expiresAt) return { status: "request_context_expired" };
          return preview.getContext?.() ?? { status: "binding_unavailable" };
        },
        async invoke(connectorId, actionName, args) {
          if (Date.now() >= expiresAt) {
            return { status: "request_context_expired", message: "This request has expired. Please try again." };
          }
          return preview.invoke(connectorId, actionName, args);
        },
      };
    }
    const pathname = new URL(request.url).pathname.replace(/\/+$/, "") || "/";
    const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
    const policy = pageContentSecurityPolicy(nonce);
    const requestHeaders = new Headers(request.headers);
    // Vinext reads the request CSP to nonce its hydration scripts.
    requestHeaders.set("Content-Security-Policy", policy);
    requestHeaders.set("X-CSP-Nonce", nonce);
    const pageRequest = new Request(request, { headers: requestHeaders });
    const response = await runWithConnectorBinding(binding, () => handler.fetch(pageRequest, env, ctx));
    const publicAsset = ["/assets/", "/_next/static/", "/cover-templates/", "/lecturer-photos/", "/skem/"].some(prefix => pathname.startsWith(prefix));
    const headers = new Headers(response.headers);
    const sameOriginPreview = headers.get("X-Frame-Options") === "SAMEORIGIN";
    headers.set("Content-Security-Policy", sameOriginPreview ? "frame-ancestors 'self'" : policy);
    headers.set("X-Frame-Options", sameOriginPreview ? "SAMEORIGIN" : "DENY");
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Referrer-Policy", headers.get("Referrer-Policy") ?? "strict-origin-when-cross-origin");
    headers.set("Cross-Origin-Opener-Policy", "same-origin");
    headers.set("Cross-Origin-Resource-Policy", "same-origin");
    // The classroom can open credentialed Google Drive previews in an iframe.
    if (standalonePages.has(pathname) && headers.get("Content-Type")?.startsWith("text/html")) {
      headers.set("Cross-Origin-Embedder-Policy", "credentialless");
    }
    if (pathname === "/reset-password") {
      headers.set("Referrer-Policy", "no-referrer");
      headers.set("X-Robots-Tag", "noindex, nofollow");
    }
    if (!publicAsset || headers.has("Set-Cookie")) {
      // Never let a second CDN cache pages or API responses containing class data.
      headers.set("Cache-Control", "private, no-store");
      headers.set("CDN-Cache-Control", "no-store");
      headers.set("Vercel-CDN-Cache-Control", "no-store");
    }
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  },
};

export default worker;
