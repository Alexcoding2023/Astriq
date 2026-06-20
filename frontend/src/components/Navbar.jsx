import { NavLink } from "react-router-dom";
import { useClerk, useUser } from "@clerk/clerk-react";
import TopicSwitcher from "./TopicSwitcher.jsx";

const links = [
  { to: "/", label: "Dashboard" },
  { to: "/graph", label: "Graph" },
  { to: "/outline", label: "Outline" },
  { to: "/study", label: "Study" },
  { to: "/chat", label: "Chat" },
];

export default function Navbar() {
  const { user } = useUser();
  const { signOut } = useClerk();

  return (
    <nav className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-3">
      <div className="flex items-center gap-8">
        <span className="text-lg font-semibold text-slate-900">Astriq</span>
        <div className="flex gap-4">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                `text-sm font-medium ${isActive ? "text-slate-900" : "text-slate-400 hover:text-slate-700"}`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </div>
        <TopicSwitcher />
      </div>
      <div className="flex items-center gap-4">
        {user && (
          <span className="text-sm text-slate-500">
            {user.primaryEmailAddress?.emailAddress}
          </span>
        )}
        <button onClick={() => signOut()} className="text-sm font-medium text-slate-500 hover:text-slate-900">
          Sign out
        </button>
      </div>
    </nav>
  );
}
