import { Navigate, Link } from "react-router-dom";
import { Attempt, Problem, useAuth, useData } from "../api";
function History() {
  const { data, error } = useData<Attempt[]>("history"),
    problems = useData<Problem[]>("problems");
  return (
    <>
      <h2>Recent submissions</h2>
      {error ||
        problems.error ||
        (!data ? (
          "Loading…"
        ) : !data.length ? (
          <Link className="accent" to="/problems">
            Choose your first problem
          </Link>
        ) : (
          <section className="panel list">
            {data.map((a) => (
              <details key={a.id} className="pad">
                <summary>
                  <span className={a.passed ? "Easy" : "Hard"}>
                    {a.passed ? "Accepted" : "Failed"}
                  </span>{" "}
                  {problems.data?.find((p) => p.id === a.pid)?.title} · {a.lang}{" "}
                  · {new Date(a.created * 1000).toLocaleString()}
                </summary>
                <pre>{a.code}</pre>
                <Link className="accent" to={"/problems/" + a.pid}>
                  Open problem
                </Link>
              </details>
            ))}
          </section>
        ))}
    </>
  );
}
export default function Profile() {
  const { user } = useAuth();
  return user ? (
    <div className="stack narrow">
      <h1>{user.username}</h1>
      <p>{user.email}</p>
      <History />
    </div>
  ) : (
    <Navigate to="/login?next=/profile" />
  );
}
