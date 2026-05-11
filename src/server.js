const express = require("express");
const http = require("http");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const WebSocket = require("ws");
const { listSessions, getSessionDetail, watchSessions, SESSIONS_DIR } = require("./sessions");

const PORT = parseInt(process.env.HERMES_TRACE_PORT) || 3883;

const app = express();

function resolvePublicDir() {
  const candidates = process.pkg
    ? [
        path.join(path.dirname(process.execPath), "public"),
        path.join(process.cwd(), "public"),
      ]
    : [
        path.join(__dirname, "..", "public"),
        path.join(__dirname, "public"),
        path.join(process.cwd(), "public"),
      ];

  return candidates.find((dir) => fs.existsSync(path.join(dir, "index.html"))) || candidates[0];
}

const PUBLIC_DIR = resolvePublicDir();

// API
app.get("/api/sessions", (req, res) => {
  const sessions = listSessions();
  res.json({ sessions, total: sessions.length });
});

app.get("/api/sessions/:id", (req, res) => {
  const detail = getSessionDetail(req.params.id);
  if (!detail) return res.status(404).json({ error: "Session not found" });
  res.json(detail);
});

// 静态文件
app.use(express.static(PUBLIC_DIR));
app.get("/{*splat}", (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, "index.html"));
});

const server = http.createServer(app);

// WebSocket
const wss = new WebSocket.Server({ server, path: "/ws" });
wss.on("connection", (socket) => {
  socket.send(JSON.stringify({ type: "connected", timestamp: Date.now() }));
});

function broadcast(data) {
  const msg = JSON.stringify(data);
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) client.send(msg);
  }
}

// 监听文件变化
let debounceTimer = null;
watchSessions((event, filename) => {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    let sessionId = null;
    if (filename.startsWith("session_") && filename.endsWith(".json")) {
      sessionId = filename.replace("session_", "").replace(".json", "");
    } else if (filename.endsWith(".jsonl")) {
      sessionId = filename.replace(".jsonl", "");
    }
    broadcast({ type: "update", filename, sessionId, timestamp: Date.now() });
  }, 500);
});

server.listen(PORT, () => {
  const url = `http://localhost:${PORT}`;
  console.log(`[hermes-trace] Dashboard: ${url}`);
  console.log(`[hermes-trace] Sessions dir: ${SESSIONS_DIR}`);

  if (process.env.HERMES_TRACE_NO_OPEN !== "1") {
    try {
      if (process.platform === "darwin") {
        const child = spawn("open", [url], { stdio: "ignore", detached: true });
        child.unref();
      }
    } catch {
      // ignore
    }
  }
});
