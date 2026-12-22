import { Link, NavLink, useNavigate } from "react-router-dom";
import { Code2, LogOut } from "lucide-react";
import { api, useAuth, useAction } from "../api";
export default function Navbar() {
  const { user, setUser } = useAuth(),
    navigate = useNavigate(),
    { busy, error, act } = useAction();
  return (
    <>
      <header>
        <nav>
          <Link to="/" className="brand">
            <b>
              <Code2 size={23} />
            </b>
            CodePlatform
          </Link>
          <div className="links">
            {["Home", "Problems", "Contests", "Leaderboard", "Discussions"].map(
              (item, i) => (
                <NavLink key={item} to={i ? "/" + item.toLowerCase() : "/"}>
                  {item}
                </NavLink>
              ),
            )}
          </div>
          <div className="row account">
            {user ? (
              <>
                <Link className="row" to="/profile">
                  <span className="avatar">{user.username[0]}</span>
                  <span className="name">{user.username}</span>
                </Link>
                <button
                  className="icon"
                  aria-label="Sign out"
                  disabled={busy}
                  onClick={() =>
                    act(async () => {
                      await api("logout", {});
                      navigate("/");
                      setUser(null);
                    })
                  }
                >
                  <LogOut size={17} />
                </button>
              </>
            ) : (
              <>
                <Link to="/login">Log in</Link>
                <Link className="primary" to="/signup">
                  Sign up
                </Link>
              </>
            )}
          </div>
        </nav>
      </header>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
