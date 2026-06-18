import { getAccessToken } from "./clerkToken";

const API_URL = import.meta.env.VITE_API_URL;

async function request(path, options = {}) {
  const token = await getAccessToken();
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
  // notes
  listNotes: () => request("/notes"),
  getNote: (id) => request(`/notes/${id}`),
  deleteNote: (id) => request(`/notes/${id}`, { method: "DELETE" }),

  // ingest
  ingestText: (title, content) =>
    jsonRequest(
      `/ingest/text?title=${encodeURIComponent(title)}&content=${encodeURIComponent(content)}`,
      "POST",
      {}
    ),
  ingestFile: async (file) => {
    const token = await getAccessToken();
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
  getGraph: () => request("/graph"),
  getConcept: (id) => request(`/graph/concept/${id}`),

  // sessions
  startSession: (conceptId) => jsonRequest("/session/start", "POST", { concept_id: conceptId }),
  sendMessage: (sessionId, userMessage) =>
    jsonRequest("/session/message", "POST", { session_id: sessionId, user_message: userMessage }),
  getSessionSummary: (sessionId) => request(`/session/${sessionId}/summary`),
};
