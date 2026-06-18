import { useEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth, useUser } from "@clerk/clerk-react";
import Navbar from "./components/Navbar.jsx";
import { setTokenGetter } from "./lib/clerkToken";
import Home from "./pages/Home.jsx";
import Graph from "./pages/Graph.jsx";
import Study from "./pages/Study.jsx";
import Login from "./pages/Login.jsx";
import SsoCallback from "./pages/SsoCallback.jsx";

function TokenSync() {
  const { getToken } = useAuth();

  useEffect(() => {
    setTokenGetter(getToken);
  }, [getToken]);

  return null;
}

function ProtectedLayout({ children }) {
  const { isSignedIn, isLoaded } = useUser();

  if (!isLoaded) return null;
  if (!isSignedIn) return <Navigate to="/login" replace />;

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="p-6">{children}</main>
    </div>
  );
}

export default function App() {
  return (
    <>
      <TokenSync />
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/sso-callback" element={<SsoCallback />} />
        <Route
          path="/"
          element={
            <ProtectedLayout>
              <Home />
            </ProtectedLayout>
          }
        />
        <Route
          path="/graph"
          element={
            <ProtectedLayout>
              <Graph />
            </ProtectedLayout>
          }
        />
        <Route
          path="/study"
          element={
            <ProtectedLayout>
              <Study />
            </ProtectedLayout>
          }
        />
      </Routes>
    </>
  );
}
