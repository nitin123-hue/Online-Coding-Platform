import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api, useAuth, useAction, User } from "../api";
export default function Access({ signup = false }: { signup?: boolean }) {
  const { setUser } = useAuth(),
    navigate = useNavigate(),
    [params] = useSearchParams(),
    { busy, error, act } = useAction();
  const next = params.get("next") || "/problems";
  const path = signup ? "signup" : "login";
  return (
    <form
      className="panel access stack"
      onSubmit={(e) => {
        e.preventDefault();
        const values = Object.fromEntries(new FormData(e.currentTarget));
        act(async () => {
          const user = await api<User>(path, values);
          navigate(/^\/[a-z0-9/]+$/.test(next) ? next : "/problems");
          setUser(user);
        });
      }}
    >
      <h1>{signup ? "Create an account" : "Welcome back"}</h1>
      {signup && (
        <label>
          Username
          <input
            required
            name="username"
            pattern="[A-Za-z0-9_]{3,20}"
            title="3–20 letters, digits or underscores"
            autoComplete="username"
          />
        </label>
      )}
      <label>
        Email
        <input required type="email" name="email" autoComplete="email" />
      </label>
      <label>
        Password
        <input
          required
          minLength={8}
          maxLength={128}
          type="password"
          name="password"
          autoComplete={signup ? "new-password" : "current-password"}
          placeholder="At least 8 characters"
        />
      </label>
      {error && <div role="alert">{error}</div>}
      <button disabled={busy} className="primary">
        {busy ? "Please wait…" : signup ? "Create account" : "Log in"}
      </button>
      <Link
        className="accent"
        to={"/" + (signup ? "login" : "signup") + "?" + params.toString()}
      >
        {signup ? "Already registered? Log in" : "New here? Create an account"}
      </Link>
    </form>
  );
}
