import { useState } from "react";
import { supabase } from "../../services/supabase";

export default function LoginScreen() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");

    if (!username || !password) {
      setMessage("Please enter your username and password.");
      return;
    }

    try {
      setLoading(true);

      const { data: loginRow, error: lookupError } = await supabase
        .rpc("get_login_profile", { p_username: username })
        .single();

      if (lookupError || !loginRow?.internal_email) {
        throw new Error("Invalid username or password.");
      }

      if (!loginRow.is_active) {
        throw new Error("This account is inactive. Contact the administrator.");
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: loginRow.internal_email,
        password,
      });

      if (signInError) {
        throw new Error("Invalid username or password.");
      }
    } catch (error) {
      setMessage(error.message || "Login failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#060816]">
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{
          backgroundImage: "url('/images/drrm-quezon-city-bg.jpg')",
        }}
      />

      <div className="absolute inset-0 bg-[#050816]/70" />
      <div className="absolute inset-0 bg-gradient-to-br from-cyan-950/30 via-transparent to-black/70" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(34,211,238,0.12),transparent_35%)]" />

      <div className="absolute inset-0 opacity-[0.08] pointer-events-none">
        <div className="h-full w-full bg-[linear-gradient(to_right,rgba(255,255,255,0.14)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.14)_1px,transparent_1px)] bg-[size:70px_70px]" />
      </div>

      <div className="relative z-10 min-h-screen flex items-center justify-center px-6">
        <div className="w-full max-w-sm">
          <div className="mb-10 text-center">
            <div className="text-cyan-400 text-[11px] tracking-[0.35em] font-bold uppercase">
              QC DRRM SYSTEM
            </div>
            <h1 className="mt-3 text-2xl md:text-3xl font-bold text-white tracking-wide">
              LOGIN ACCESS
            </h1>
            <p className="mt-2 text-sm text-cyan-100/70">
              Authorized personnel only
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-[11px] tracking-[0.28em] text-cyan-300/80 mb-2">
                USERNAME
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder=""
                autoComplete="username"
                className="w-full bg-transparent border-0 border-b border-cyan-500/50 px-0 py-3 text-sm text-white outline-none placeholder:text-cyan-100/30 focus:border-cyan-300 focus:ring-0"
              />
            </div>

            <div>
              <label className="block text-[11px] tracking-[0.28em] text-cyan-300/80 mb-2">
                PASSWORD
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder=""
                autoComplete="current-password"
                className="w-full bg-transparent border-0 border-b border-cyan-500/50 px-0 py-3 text-sm text-white outline-none placeholder:text-cyan-100/30 focus:border-cyan-300 focus:ring-0"
              />
            </div>

            {message && (
              <div className="text-[12px] text-red-300 border-l-2 border-red-400 pl-3">
                {message}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full border border-cyan-500/60 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-200 py-3 text-sm font-bold tracking-[0.2em] transition-all duration-200 disabled:opacity-50 shadow-[0_0_18px_rgba(34,211,238,0.10)]"
            >
              {loading ? "LOGGING IN..." : "LOGIN"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}