import { useState } from "react";
import Dashboard from "../components/Dashboard.jsx";
import UploadPanel from "../components/UploadPanel.jsx";

export default function Home() {
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <UploadPanel onIngested={() => setRefreshKey((k) => k + 1)} />
      <Dashboard key={refreshKey} />
    </div>
  );
}
