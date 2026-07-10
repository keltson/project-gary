import { NavLink } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `px-3 py-1.5 text-sm rounded-md transition ${
    isActive ? "bg-zinc-800 text-zinc-100" : "text-zinc-400 hover:text-zinc-200"
  }`;

export default function NavBar() {
  const { session } = useAuth();

  return (
    <nav className="sticky top-0 z-10 border-b border-zinc-800 bg-zinc-950/90 backdrop-blur">
      <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold tracking-tight text-zinc-100">MTG Finance</span>
          <div className="flex items-center gap-1">
            <NavLink to="/" className={linkClass} end>
              Search
            </NavLink>
            <NavLink to="/lists" className={linkClass}>
              Dashboard
            </NavLink>
          </div>
        </div>
        {session && (
          <button
            onClick={() => supabase.auth.signOut()}
            className="text-sm text-zinc-500 hover:text-zinc-300"
          >
            Sign out
          </button>
        )}
      </div>
    </nav>
  );
}
