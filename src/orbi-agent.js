// HTTP + SSE client for the Orbi AI Pet Career Companion Agent backend.
'use strict';
window.createOrbiAgentClient = function ({ getApiBase, getUserId }) {
 const apiBase = () => {
  const b = typeof getApiBase === 'function' ? getApiBase() : '';
  if (b) return b.replace(/\/+$/, '');
  if (location.protocol === 'http:' || location.protocol === 'https:') return location.origin;
  return 'http://127.0.0.1:8000';
 };

 const uid = () => (typeof getUserId === 'function' ? getUserId() : 'orbi_guest');

 async function requestJson(path, { method = 'GET', body } = {}) {
  const opts = {
   method,
   headers: { 'Content-Type': 'application/json' },
  };
  if (body !== undefined) opts.body = JSON.stringify(body);
  const res = await fetch(`${apiBase()}${path}`, opts);
  if (!res.ok) {
   let detail = `HTTP ${res.status}`;
   try {
    const err = await res.json();
    detail = err.detail || err.message || detail;
   } catch {}
   throw new Error(detail);
  }
  return res.json();
 }

 async function bootstrap() {
  return requestJson(`/api/agent/bootstrap?user_id=${encodeURIComponent(uid())}`);
 }

 async function updateConsent({ memory, profile, game, displayName } = {}) {
  return requestJson('/api/agent/consent', {
   method: 'POST',
   body: {
    user_id: uid(),
    memory,
    profile,
    game,
    display_name: displayName,
   },
  });
 }

 async function getProfile() {
  return requestJson(`/api/agent/profile?user_id=${encodeURIComponent(uid())}`);
 }

 async function addProfileItem({ dimension, key, value, status = 'confirmed' }) {
  return requestJson('/api/agent/profile/items', {
   method: 'POST',
   body: { user_id: uid(), dimension, key, value, status },
  });
 }

 async function updateProfileItem(itemId, { value, status, acceptConflict = false, dismissConflict = false } = {}) {
  return requestJson(`/api/agent/profile/items/${itemId}`, {
   method: 'PATCH',
   body: {
    user_id: uid(),
    value,
    status,
    accept_conflict: acceptConflict,
    dismiss_conflict: dismissConflict,
   },
  });
 }

 async function deleteProfileItem(itemId) {
  return requestJson(`/api/agent/profile/items/${itemId}?user_id=${encodeURIComponent(uid())}`, {
   method: 'DELETE',
  });
 }

 async function extractProfile({ source = 'chat', force = true } = {}) {
  return requestJson('/api/agent/profile/extract', {
   method: 'POST',
   body: { user_id: uid(), source, force },
  });
 }

 async function updateMemory(memoryId, { status, summary } = {}) {
  return requestJson(`/api/agent/memories/${memoryId}`, {
   method: 'PATCH',
   body: { user_id: uid(), status, summary },
  });
 }

 async function deleteMemory(memoryId) {
  return requestJson(`/api/agent/memories/${memoryId}?user_id=${encodeURIComponent(uid())}`, {
   method: 'DELETE',
  });
 }

 async function proactive({ trigger = 'greeting', scene = '', packId = 'LD-01', extraNote = '', saveToHistory = true } = {}) {
  return requestJson('/api/agent/proactive', {
   method: 'POST',
   body: {
    user_id: uid(),
    trigger,
    scene,
    pack_id: packId,
    extra_note: extraNote,
    save_to_history: saveToHistory,
   },
  });
 }

 async function sendGameEvent(eventType, payload = {}) {
  try {
   return await requestJson('/api/agent/game-events', {
    method: 'POST',
    body: { user_id: uid(), event_type: eventType, payload },
   });
  } catch (err) {
   console.debug('[orbi-agent] game event skipped:', eventType, err?.message);
   return { ok: false };
  }
 }

 async function clearMessages() {
  return requestJson(`/api/agent/messages?user_id=${encodeURIComponent(uid())}`, {
   method: 'DELETE',
  });
 }

 async function wipeAllData() {
  return requestJson(`/api/agent/user-data?user_id=${encodeURIComponent(uid())}`, {
   method: 'DELETE',
  });
 }

 async function streamChat({
  message,
  mode = 'free',
  scene = '',
  sessionId = 'text_default',
  ephemeralHistory = [],
  signal,
  onMeta,
  onDelta,
  onDone,
  onError,
 }) {
  const res = await fetch(`${apiBase()}/api/agent/chat`, {
   method: 'POST',
   headers: { 'Content-Type': 'application/json' },
   body: JSON.stringify({
    user_id: uid(),
    session_id: sessionId,
    message,
    mode,
    scene,
    ephemeral_history: ephemeralHistory,
   }),
   signal,
  });

  if (!res.ok || !res.body) {
   let detail = `HTTP ${res.status}`;
   try {
    const err = await res.json();
    detail = err.detail || err.message || detail;
   } catch {}
   throw new Error(detail);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let currentEvent = 'message';
  let dataLines = [];

  const flushEvent = () => {
   if (!dataLines.length) return;
   const raw = dataLines.join('\n');
   const ev = currentEvent;
   currentEvent = 'message';
   dataLines = [];
   let payload = {};
   try { payload = JSON.parse(raw); } catch { return; }
   if (ev === 'meta') onMeta?.(payload);
   else if (ev === 'delta') onDelta?.(payload);
   else if (ev === 'done') onDone?.(payload);
   else if (ev === 'error') onError?.(payload);
  };

  while (true) {
   const { value, done } = await reader.read();
   if (done) break;
   buffer += decoder.decode(value, { stream: true });
   const lines = buffer.split(/\r?\n/);
   buffer = lines.pop() || '';
   for (const line of lines) {
    if (!line.trim()) {
     flushEvent();
     continue;
    }
    if (line.startsWith('event:')) {
     currentEvent = line.slice(6).trim();
    } else if (line.startsWith('data:')) {
     dataLines.push(line.slice(5).trimStart());
    }
   }
  }
  flushEvent();
 }

 return {
  getUserId: uid,
  bootstrap,
  updateConsent,
  getProfile,
  addProfileItem,
  updateProfileItem,
  deleteProfileItem,
  extractProfile,
  updateMemory,
  deleteMemory,
  proactive,
  sendGameEvent,
  clearMessages,
  wipeAllData,
  streamChat,
 };
};
