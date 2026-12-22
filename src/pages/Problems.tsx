import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Bookmark,
  Circle,
  CheckCircle2,
  Search,
  ArrowUpRight,
} from "lucide-react";
import { api, Problem, useData, useAuth, useAction } from "../api";
export function ProblemList({
  items,
  refresh,
}: {
  items: Problem[];
  refresh: () => void;
}) {
  const { user } = useAuth(),
    navigate = useNavigate(),
    { busy, error, act } = useAction();
  return (
    <div className="panel list">
      {error && <p role="alert">{error}</p>}
      <div className="problem labels">
        <span>Problem</span>
        <span>Difficulty</span>
        <span>Topic</span>
        <span>Solvers</span>
        <span>Save</span>
      </div>
      {!items.length && <p className="pad">No problems match these filters.</p>}
      {items.map((p) => (
        <div className="problem" key={p.id}>
          <Link to={"/problems/" + p.id} className="row">
            {p.solved ? (
              <CheckCircle2 aria-label="Solved" size={18} color="#12835e" />
            ) : (
              <Circle size={17} color="#b4b8c7" />
            )}
            {p.title}
            <ArrowUpRight className="hover" size={15} />
          </Link>
          <span className={p.difficulty}>{p.difficulty}</span>
          <span>{p.tags[0]}</span>
          <span>{p.count}</span>
          <button
            className="icon"
            disabled={busy}
            aria-label={(p.saved ? "Unsave " : "Save ") + p.title}
            onClick={() =>
              user
                ? act(async () => {
                    await api(
                      "problems/" + p.id + "/save?saved=" + !p.saved,
                      {},
                      "PUT",
                    );
                    refresh();
                  })
                : navigate("/login?next=/problems")
            }
          >
            <Bookmark size={17} fill={p.saved ? "currentColor" : "none"} />
          </button>
        </div>
      ))}
    </div>
  );
}
export default function Problems() {
  const { data, error, reload } = useData<Problem[]>("problems");
  const [q, search] = useState(""),
    [level, filter] = useState(""),
    [status, show] = useState(""),
    [topic, setTopic] = useState("");
  if (!data) return error || "Loading…";
  const items = data.filter(
    (p) =>
      (!level || level === p.difficulty) &&
      (!topic || p.tags.includes(topic)) &&
      (!status ||
        (status === "Saved"
          ? p.saved
          : status === "Solved"
            ? p.solved
            : !p.solved)) &&
      [p.title, ...p.tags]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase().trim()),
  );
  return (
    <>
      <div className="between">
        <h1>Problems</h1>
        <span>
          {data.filter((p) => p.solved).length} / {data.length} solved
        </span>
      </div>
      <section className="filters row">
        <label className="row">
          <Search size={18} />
          <input
            placeholder="Search problems or topics"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        {["Difficulty", "Topic", "Status"].map((name, i) => (
          <select
            key={name}
            aria-label={name}
            onChange={(e) => [filter, setTopic, show][i](e.target.value)}
          >
            <option value="">{name}</option>
            {[
              ["Easy", "Medium", "Hard"],
              [...new Set(data.flatMap((p) => p.tags))],
              ["Solved", "Unsolved", "Saved"],
            ][i].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        ))}
      </section>
      <ProblemList items={items} refresh={reload} />
    </>
  );
}
