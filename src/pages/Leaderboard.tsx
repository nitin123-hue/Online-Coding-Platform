import { useData, Rank, useAuth } from "../api";
export function Rankings({ items }: { items: Rank[] }) {
  const { user } = useAuth();
  return (
    <div className="panel list">
      {!items.length ? (
        <p className="pad">No scores yet.</p>
      ) : (
        items.map((r) => (
          <div className="between pad" key={r.username}>
            <div className="row">
              <span className="mono">
                {items.findIndex((x) => x.score === r.score) + 1}
              </span>
              <span className="avatar">{r.username[0]}</span>
              <strong>{r.username}</strong>
              {r.username === user?.username && " (you)"}
            </div>
            <b>{r.score} solved</b>
          </div>
        ))
      )}
    </div>
  );
}
export default function Leaderboard() {
  const { data, error } = useData<Rank[]>("leaderboard");
  return (
    <div className="narrow stack">
      <h1>Leaderboard</h1>
      <p>Top 100 by distinct problems solved. Equal scores share a rank.</p>
      {data ? <Rankings items={data} /> : error || "Loading…"}
    </div>
  );
}
