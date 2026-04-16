const express = require("express");
const http = require("http");
const path = require("path");
const WebSocket = require("ws");
const { listSessions, getSessionDetail, watchSessions, SESSIONS_DIR } = require("./sessions");

const PORT = parseInt(process.env.HERMES_TRACE_PORT) || 3883;

const app = express();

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
app.use(express.static(path.join(__dirname, "..", "public")));
app.get("/{*splat}", (req, res) => {
  res.sendFile(path.join(__dirname, "..", "public", "index.html"));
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
  console.log(`[hermes-trace] Dashboard: http://localhost:${PORT}`);
  console.log(`[hermes-trace] Sessions dir: ${SESSIONS_DIR}`);
});
