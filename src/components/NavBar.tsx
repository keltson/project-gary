import { NavLink } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `px-3 py-2 text-sm rounded ${isActive ? "bg-zinc-800 text-zinc-100" : "text-zinc-400 hover:text-zinc-200"}`;

export default function NavBar() {
  const { session } = useAuth();

  return (
    <nav className="flex items-center justify-between border-b border-zinc-800 px-4 py-2">
      <div className="flex items-center gap-1">
        <span className="mr-2 text-sm font-semibold text-zinc-100">MTG Finance</span>
        <NavLink to="/" className={linkClass} end>
          Search
        </NavLink>
        <NavLink to="/lists" className={linkClass}>
          Lists
        </NavLink>
      </div>
      {session && (
        <button
          onClick={() => supabase.auth.signOut()}
          className="text-sm text-zinc-500 hover:text-zinc-300"
        >
          Sign out
        </button>
      )}
    </nav>
  );
}
