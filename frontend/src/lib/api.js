import { getAccessToken } from "./clerkToken";

const API_URL = import.meta.env.VITE_API_URL;

async function requireToken() {
  const token = await getAccessToken();
  if (!token) {
    throw new Error("Not signed in. Please refresh and sign in again.");
  }
  return token;
}

async function request(path, options = {}) {
  const token = await requireToken();
  const headers = {
    Authorization: `Bearer ${token}`,
    ...options.headers,
  };

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`API error ${res.status}: ${body}`);
  }
  return res.json();
}

function jsonRequest(path, method, body) {
  return request(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export const api = {
  // topics
  listTopics: () => request("/topics"),
  createTopic: (name) => jsonRequest("/topics", "POST", { name }),
  renameTopic: (id, name) => jsonRequest(`/topics/${id}`, "PATCH", { name }),
  updateOutline: (id, outline) => jsonRequest(`/topics/${id}`, "PATCH", { outline }),
  generateOutline: (id) => request(`/topics/${id}/outline/generate`, { method: "POST" }),
  clearTopic: (id) => request(`/topics/${id}/clear`, { method: "POST" }),
  deleteTopic: (id) => request(`/topics/${id}`, { method: "DELETE" }),

  // notes
  listNotes: (topicId) => request(`/notes?topic_id=${topicId}`),
  getNote: (id) => request(`/notes/${id}`),
  updateNote: (id, fields) => jsonRequest(`/notes/${id}`, "PATCH", fields),
  deleteNote: (id) => request(`/notes/${id}`, { method: "DELETE" }),

  // ingest (topic is chosen automatically by the AI based on content)
  ingestText: (title, content) =>
    jsonRequest(
      `/ingest/text?title=${encodeURIComponent(title)}&content=${encodeURIComponent(content)}`,
      "POST",
      {}
    ),
  ingestFile: async (file) => {
    const token = await requireToken();
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch(`${API_URL}/ingest/file`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    if (!res.ok) throw new Error(`Upload failed: ${await res.text()}`);
    return res.json();
  },
  ingestYoutube: (url, title) => jsonRequest("/ingest/youtube", "POST", { url, title }),

  // graph
  getGraph: (topicId) => request(`/graph?topic_id=${topicId}`),
  getConcept: (id) => request(`/graph/concept/${id}`),
  updateConcept: (id, fields) => jsonRequest(`/graph/concept/${id}`, "PATCH", fields),
  deleteConcept: (id) => request(`/graph/concept/${id}`, { method: "DELETE" }),
  deleteLink: (id) => request(`/graph/link/${id}`, { method: "DELETE" }),

  // sessions
  listSessions: (topicId) => request(`/session?topic_id=${topicId}`),
  startSession: (conceptId) => jsonRequest("/session/start", "POST", { concept_id: conceptId }),
  sendMessage: (sessionId, userMessage) =>
    jsonRequest("/session/message", "POST", { session_id: sessionId, user_message: userMessage }),
  getSessionSummary: (sessionId) => request(`/session/${sessionId}/summary`),
};
