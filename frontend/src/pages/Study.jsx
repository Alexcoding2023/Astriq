import { useLocation, useNavigate } from "react-router-dom";
import SessionView from "../components/SessionView.jsx";

export default function Study() {
  const location = useLocation();
  const navigate = useNavigate();
  const conceptId = location.state?.conceptId;

  if (!conceptId) {
    return (
      <p className="text-sm text-slate-400">
        Pick a concept from the{" "}
        <button onClick={() => navigate("/graph")} className="underline">
          knowledge graph
        </button>{" "}
        to start a study session.
      </p>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <SessionView conceptId={conceptId} onClose={() => navigate("/")} />
    </div>
  );
}
