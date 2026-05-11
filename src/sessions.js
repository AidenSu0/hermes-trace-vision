const fs = require("fs");
const path = require("path");

const SESSIONS_DIR = process.env.HERMES_SESSIONS_DIR || path.join(require("os").homedir(), ".hermes", "sessions");

function readIndex() {
  const indexPath = path.join(SESSIONS_DIR, "sessions.json");
  if (!fs.existsSync(indexPath)) return {};
  try {
    return JSON.parse(fs.readFileSync(indexPath, "utf8"));
  } catch {
    return {};
  }
}

function listSessionFiles() {
  if (!fs.existsSync(SESSIONS_DIR)) return [];
  const files = fs.readdirSync(SESSIONS_DIR);
  const jsonFiles = files.filter((f) => f.startsWith("session_") && f.endsWith(".json"));

  return jsonFiles.map((f) => {
    const stat = fs.statSync(path.join(SESSIONS_DIR, f));
    const sessionId = f.replace("session_", "").replace(".json", "");
    return { filename: f, sessionId, mtime: stat.mtimeMs };
  }).sort((a, b) => b.mtime - a.mtime);
}

function listSessions() {
  const index = readIndex();
  const sessionFiles = listSessionFiles();

  return sessionFiles.map((sf) => {
    const meta = readSessionMeta(sf.sessionId);
    if (!meta) return null;

    const indexEntry = Object.values(index).find((e) => e.session_id === sf.sessionId);

    return {
      session_id: sf.sessionId,
      model: meta.model || null,
      platform: meta.platform || null,
      session_start: meta.session_start || null,
      last_updated: meta.last_updated || null,
      message_count: meta.message_count || 0,
      system_prompt_preview: (meta.system_prompt || "").slice(0, 200),
      display_name: indexEntry?.display_name || null,
      chat_type: indexEntry?.chat_type || null,
      input_tokens: indexEntry?.input_tokens || 0,
      output_tokens: indexEntry?.output_tokens || 0,
      total_tokens: indexEntry?.total_tokens || 0,
      mtime: sf.mtime,
    };
  }).filter(Boolean);
}

function readSessionMeta(sessionId) {
  const metaPath = path.join(SESSIONS_DIR, `session_${sessionId}.json`);
  if (!fs.existsSync(metaPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(metaPath, "utf8"));
  } catch {
    return null;
  }
}

function readSessionJsonl(sessionId) {
  const jsonlPath = path.join(SESSIONS_DIR, `${sessionId}.jsonl`);
  if (!fs.existsSync(jsonlPath)) return [];
  try {
    const content = fs.readFileSync(jsonlPath, "utf8");
    return content
      .split("\n")
      .filter((line) => line.trim())
      .map((line) => {
        try {
          return JSON.parse(line);
        } catch {
          return null;
        }
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

function getSessionDetail(sessionId) {
  const meta = readSessionMeta(sessionId);
  if (!meta) return null;

  const jsonlPath = path.join(SESSIONS_DIR, `${sessionId}.jsonl`);
  const jsonlLines = fs.existsSync(jsonlPath) ? readSessionJsonl(sessionId) : [];

  let sessionMetaLine = null;
  const messages = [];

  for (const line of jsonlLines) {
    if (line.role === "session_meta") {
      sessionMetaLine = line;
    } else {
      messages.push(line);
    }
  }

  // 回退：当没有独立 jsonl 文件时，使用 meta 中内嵌的 messages 字段
  if (messages.length === 0 && Array.isArray(meta.messages)) {
    for (const m of meta.messages) {
      if (m && m.role !== "session_meta") messages.push(m);
    }
  }

  // 将消息按对话轮次分组
  const turns = groupIntoTurns(messages);

  return {
    meta: {
      session_id: meta.session_id,
      model: meta.model,
      base_url: meta.base_url,
      platform: meta.platform,
      session_start: meta.session_start,
      last_updated: meta.last_updated,
      message_count: meta.message_count,
      system_prompt: meta.system_prompt,
      tool_count: (meta.tools || []).length,
      tools: (meta.tools || []).map((t) => ({
        name: t.function?.name || "unknown",
        description: (t.function?.description || "").slice(0, 150),
      })),
    },
    turns,
    raw_message_count: messages.length,
  };
}

function groupIntoTurns(messages) {
  const turns = [];
  let current = null;

  for (const msg of messages) {
    if (msg.role === "user") {
      if (current) turns.push(current);
      current = { user: msg, messages: [] };
    } else if (msg.role === "assistant" || msg.role === "tool" || msg.role === "function" || msg.role === "ipython") {
      if (!current) current = { user: null, messages: [] };
      current.messages.push(msg);
    }
  }
  if (current) turns.push(current);

  return turns;
}

function watchSessions(callback) {
  if (!fs.existsSync(SESSIONS_DIR)) return null;
  const watcher = fs.watch(SESSIONS_DIR, { persistent: false }, (eventType, filename) => {
    if (filename && (filename.endsWith(".json") || filename.endsWith(".jsonl"))) {
      callback(eventType, filename);
    }
  });
  return watcher;
}

module.exports = { listSessions, getSessionDetail, readSessionMeta, readSessionJsonl, watchSessions, SESSIONS_DIR };
