/**
 * One-time: creates a Google OAuth refresh token for Calendar + Meet booking.
 *
 * 1. In Cloud Console (project fundora-513906):
 *    APIs & Services → Credentials → Create Credentials → OAuth client ID
 *    Application type: Desktop app
 * 2. Download the JSON, or set GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET
 * 3. Run: node scripts/get-google-token.mjs
 * 4. Put the printed values into Vercel env for the portfolio project
 */

import http from "node:http";
import { URL } from "node:url";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

const SCOPES = [
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar"
].join(" ");

const PORT = 53682;
const REDIRECT = `http://127.0.0.1:${PORT}/oauth2callback`;

async function ask(prompt) {
  const rl = createInterface({ input, output });
  const answer = (await rl.question(prompt)).trim();
  rl.close();
  return answer;
}

async function main() {
  const clientId = process.env.GOOGLE_CLIENT_ID || (await ask("GOOGLE_CLIENT_ID: "));
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET || (await ask("GOOGLE_CLIENT_SECRET: "));
  if (!clientId || !clientSecret) {
    console.error("Client id and secret are required.");
    process.exit(1);
  }

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", REDIRECT);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", SCOPES);
  authUrl.searchParams.set("access_type", "offline");
  authUrl.searchParams.set("prompt", "consent");

  console.log("\nOpen this URL, sign in as work.rehankamboh@gmail.com, and allow Calendar access:\n");
  console.log(authUrl.toString());
  console.log("\nWaiting for the browser redirect…\n");

  const code = await new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      try {
        const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
        if (url.pathname !== "/oauth2callback") {
          res.writeHead(404);
          res.end("Not found");
          return;
        }
        const err = url.searchParams.get("error");
        const authCode = url.searchParams.get("code");
        if (err || !authCode) {
          res.writeHead(400, { "Content-Type": "text/plain" });
          res.end("Authorization failed. You can close this tab.");
          server.close();
          reject(new Error(err || "No code"));
          return;
        }
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end("<h1>Connected</h1><p>You can close this tab and return to the terminal.</p>");
        server.close();
        resolve(authCode);
      } catch (e) {
        reject(e);
      }
    });
    server.listen(PORT, "127.0.0.1");
  });

  const body = new URLSearchParams({
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: REDIRECT,
    grant_type: "authorization_code"
  });

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body
  });
  const tokens = await tokenRes.json();
  if (!tokenRes.ok || !tokens.refresh_token) {
    console.error("Token exchange failed:", tokens);
    process.exit(1);
  }

  console.log("\nAdd these to Vercel → portfolio → Settings → Environment Variables (Production):\n");
  console.log(`GOOGLE_CLIENT_ID=${clientId}`);
  console.log(`GOOGLE_CLIENT_SECRET=${clientSecret}`);
  console.log(`GOOGLE_REFRESH_TOKEN=${tokens.refresh_token}`);
  console.log("\nThen redeploy the portfolio.\n");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
