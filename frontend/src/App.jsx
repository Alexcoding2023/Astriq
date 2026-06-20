import { useEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth, useUser } from "@clerk/clerk-react";
import Navbar from "./components/Navbar.jsx";
import { setTokenGetter } from "./lib/clerkToken";
import { TopicProvider, useTopic } from "./lib/TopicContext.jsx";
import Home from "./pages/Home.jsx";
import Graph from "./pages/Graph.jsx";
import Study from "./pages/Study.jsx";
import Chat from "./pages/Chat.jsx";
import Outline from "./pages/Outline.jsx";
import Login from "./pages/Login.jsx";
import SsoCallback from "./pages/SsoCallback.jsx";

function TokenSync() {
  const { getToken } = useAuth();

  useEffect(() => {
    setTokenGetter(getToken);
  }, [getToken]);

  return null;
}

function AppShell() {
  const { loading } = useTopic();
  if (loading) return null;

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="p-6">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/graph" element={<Graph />} />
          <Route path="/study" element={<Study />} />
          <Route path="/chat" element={<Chat />} />
          <Route path="/outline" element={<Outline />} />
        </Routes>
      </main>
    </div>
  );
}

function AuthenticatedApp() {
  const { isSignedIn, isLoaded } = useUser();

  if (!isLoaded) return null;
  if (!isSignedIn) return <Navigate to="/login" replace />;

  return (
    <TopicProvider>
      <AppShell />
    </TopicProvider>
  );
}

export default function App() {
  return (
    <>
      <TokenSync />
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/sso-callback" element={<SsoCallback />} />
        <Route path="/*" element={<AuthenticatedApp />} />
      </Routes>
    </>
  );
}
