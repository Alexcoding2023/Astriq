import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "./api";

const TopicContext = createContext(null);

const STORAGE_KEY = "astriq_topic_id";

export function TopicProvider({ children }) {
  const [topics, setTopics] = useState([]);
  const [currentTopicId, setCurrentTopicId] = useState(() => localStorage.getItem(STORAGE_KEY));
  const [loading, setLoading] = useState(true);

  const refreshTopics = useCallback(async () => {
    const list = await api.listTopics();
    setTopics(list);
    return list;
  }, []);

  useEffect(() => {
    (async () => {
      let list = await refreshTopics();

      if (list.length === 0) {
        const created = await api.createTopic("General");
        list = [created];
        setTopics(list);
      }

      const stored = localStorage.getItem(STORAGE_KEY);
      const validStored = list.find((t) => t.id === stored);
      setCurrentTopicId(validStored ? stored : list[0].id);
      setLoading(false);
    })();
  }, [refreshTopics]);

  function selectTopic(id) {
    setCurrentTopicId(id);
    localStorage.setItem(STORAGE_KEY, id);
  }

  async function addTopic(name) {
    const created = await api.createTopic(name);
    setTopics((prev) => [...prev, created]);
    selectTopic(created.id);
    return created;
  }

  const currentTopic = topics.find((t) => t.id === currentTopicId) || null;

  return (
    <TopicContext.Provider
      value={{ topics, currentTopicId, currentTopic, loading, selectTopic, addTopic, refreshTopics }}
    >
      {children}
    </TopicContext.Provider>
  );
}

export function useTopic() {
  const ctx = useContext(TopicContext);
  if (!ctx) throw new Error("useTopic must be used within a TopicProvider");
  return ctx;
}
