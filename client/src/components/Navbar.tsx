import { Link, useNavigate } from "react-router-dom";
import { useAuthStore } from "../stores/authStore";

export default function Navbar() {
    const navigate = useNavigate();
    //selector
    const user = useAuthStore((s) => s.user);
    const logout = useAuthStore((s) => s.logout);
    const isAdmin = useAuthStore((s) => s.isAdmin);

    return(
        <header className="bg-brand text-white">
            <nav className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
                <Link to="/" className="text-xl font-bold tracking-tight">
                    BusGo
                </Link>

                <div className="flex items-center gap-4 text-sm">
                    {user ? (
                        <>
                            {isAdmin() && (
                                <span className="rounded-full bg-brand-light px-2 py-0.5 text-xs font-semibold text-brand-dark">
                                    Admin
                                </span>
                            )}
                            <span className="hidden sm:inline">Hi, {user.name}</span>
                            <button
                                onClick={() => {
                                    logout();
                                    navigate("/");
                                }}
                                className="rounded-lg border border-white/40 px-3 py-1.5 font-medium hover:bg-white/10"
                            >
                                Log out
                            </button>
                        </>
                    ) : (
                        <>
                            <Link to="/login" className="font-medium hover:underline">
                                Log in
                            </Link>
                            <Link to="/register" className="rounded-lg bg-cta px-3 py-1.5 font-semibold text-cta-text hover:brightness-110">
                                Sign up
                            </Link>
                        </>
                    )}
                </div>
            </nav>
        </header>
    )
}