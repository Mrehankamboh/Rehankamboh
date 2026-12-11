const EMAIL = "work.rehankamboh@gmail.com";
const HOST = "Asia/Karachi";
const SLOT_MS = 30 * 60 * 1000;

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
}

function isAllowedOrigin(origin) {
  if (!origin) return true;
  try {
    const host = new URL(origin).hostname;
    return (
      host === "rehankamboh.dev" ||
      host === "www.rehankamboh.dev" ||
      host === "rehankamboh.vercel.app" ||
      host.endsWith(".vercel.app") ||
      host === "127.0.0.1" ||
      host === "localhost"
    );
  } catch {
    return false;
  }
}

async function getAccessToken() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;
  if (!clientId || !clientSecret || !refreshToken) {
    const err = new Error("Google Calendar is not connected yet.");
    err.code = "NOT_CONFIGURED";
    throw err;
  }
  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
    grant_type: "refresh_token"
  });
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) {
    const err = new Error(data.error_description || data.error || "Token refresh failed");
    err.code = "TOKEN";
    throw err;
  }
  return data.access_token;
}

async function createMeetEvent({ name, email, note, startMs }) {
  const token = await getAccessToken();
  const endMs = startMs + SLOT_MS;
  const requestId = `bk-${startMs}-${Math.random().toString(36).slice(2, 10)}`;
  const event = {
    summary: `Call with ${name}`,
    description: [
      `Booked from rehankamboh.dev`,
      `Guest: ${name} <${email}>`,
      note ? `Note: ${note}` : null
    ]
      .filter(Boolean)
      .join("\n"),
    start: { dateTime: new Date(startMs).toISOString(), timeZone: HOST },
    end: { dateTime: new Date(endMs).toISOString(), timeZone: HOST },
    attendees: [{ email }, { email: EMAIL }],
    conferenceData: {
      createRequest: {
        requestId,
        conferenceSolutionKey: { type: "hangoutsMeet" }
      }
    },
    reminders: { useDefault: true }
  };

  const url =
    "https://www.googleapis.com/calendar/v3/calendars/primary/events" +
    "?conferenceDataVersion=1&sendUpdates=all";
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(event)
  });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.error?.message || "Calendar create failed");
    err.code = "CALENDAR";
    err.details = data;
    throw err;
  }
  const meetLink =
    data.hangoutLink ||
    data.conferenceData?.entryPoints?.find((p) => p.entryPointType === "video")?.uri ||
    null;
  return {
    eventId: data.id,
    htmlLink: data.htmlLink || null,
    meetLink,
    start: data.start?.dateTime || null,
    end: data.end?.dateTime || null
  };
}

module.exports = async function handler(req, res) {
  const origin = req.headers.origin || "";
  if (origin && isAllowedOrigin(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    return res.end();
  }
  if (req.method !== "POST") {
    return json(res, 405, { ok: false, error: "Use POST." });
  }
  if (origin && !isAllowedOrigin(origin)) {
    return json(res, 403, { ok: false, error: "Origin not allowed." });
  }

  let body;
  try {
    body = await readBody(req);
  } catch {
    return json(res, 400, { ok: false, error: "Invalid JSON." });
  }

  if (body.website) {
    return json(res, 200, { ok: true, ignored: true });
  }

  const name = String(body.name || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const note = String(body.note || "").trim().slice(0, 500);
  const startMs = Number(body.startMs);

  if (name.length < 2 || name.length > 80) {
    return json(res, 400, { ok: false, error: "Please enter your name." });
  }
  if (!isEmail(email)) {
    return json(res, 400, { ok: false, error: "That email doesn’t look right." });
  }
  if (!Number.isFinite(startMs) || startMs < Date.now() + 20 * 60 * 1000) {
    return json(res, 400, { ok: false, error: "Pick a future time." });
  }

  try {
    const booked = await createMeetEvent({ name, email, note, startMs });
    return json(res, 200, {
      ok: true,
      meetLink: booked.meetLink,
      eventId: booked.eventId,
      htmlLink: booked.htmlLink,
      host: EMAIL
    });
  } catch (err) {
    return json(res, err.code === "NOT_CONFIGURED" ? 503 : 502, {
      ok: false,
      error: err.message || "Booking failed.",
      code: err.code || "ERROR"
    });
  }
};
