import { CheckCircle2, ArrowRight } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { api, Problem, Rank, useData, useAuth, useAction } from "../api";
import { Rankings } from "./Leaderboard";
interface Contest {
  week: string;
  joined: boolean;
  problems: Problem[];
  ranks: Rank[];
}
export default function Contests() {
  const { data, error, reload } = useData<Contest>("contest"),
    { user } = useAuth(),
    navigate = useNavigate(),
    action = useAction();
  if (!data) return error || "Loading…";
  const end = new Date(Date.parse(data.week) + 7 * 86400000);
  return (
    <div className="narrow stack">
      <h1>Weekly contest</h1>
      <p>
        Join before submitting. Each problem you solve this round earns one
        point. The round ends {end.toLocaleString()}.
      </p>
      {!data.joined && (
        <button
          className="primary"
          disabled={action.busy}
          onClick={() =>
            user
              ? action.act(async () => {
                  await api("contest", {});
                  reload();
                })
              : navigate("/login?next=/contests")
          }
        >
          Join contest
        </button>
      )}
      {action.error && <p role="alert">{action.error}</p>}
      <div className="panel list">
        {data.problems.map((p) => (
          <Link key={p.id} className="between pad" to={"/problems/" + p.id}>
            <strong className="row">
              {p.solved && <CheckCircle2 color="green" size={18} />}
              {p.title}
            </strong>
            <span className="row">
              <span className={p.difficulty}>{p.difficulty}</span>
              <ArrowRight size={16} />
            </span>
          </Link>
        ))}
      </div>
      <h2>Standings</h2>
      <Rankings items={data.ranks} />
    </div>
  );
}
