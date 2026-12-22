import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  RotateCcw,
  ChevronRight,
  ChevronLeft,
} from "lucide-react";
import { useState } from "react";
import { Problem, useData, useAuth } from "../api";
import { ProblemList } from "./Problems";
const nodes = [
  [200, 34],
  [108, 102],
  [292, 102],
  [62, 170],
  [154, 170],
  [246, 170],
  [338, 170],
];
const values = [4, 2, 6, 1, 3, 5, 7];
function Traversal() {
  const [step, setStep] = useState(3);
  return (
    <div className="tree">
      <div className="between">
        <strong>Inorder traversal</strong>
        <span className="mono">{step} / 7</span>
      </div>
      <svg
        viewBox="0 0 400 202"
        role="img"
        aria-label={
          "Inorder traversal, visited " +
          values
            .filter((n) => n <= step)
            .sort()
            .join(", ")
        }
      >
        {nodes.slice(1).map(([x, y], i) => {
          const [a, b] = nodes[Math.floor(i / 2)];
          return (
            <path
              key={i}
              d={`M${a} ${b} L${x} ${y}`}
              stroke="#aaa9d9"
              strokeWidth="2"
            />
          );
        })}
        {nodes.map(([x, y], i) => {
          const n = values[i];
          return (
            <g key={i}>
              {n === step && <circle cx={x} cy={y} r="28" fill="#d8ceff" />}
              <circle
                cx={x}
                cy={y}
                r="20"
                fill={n <= step ? "#5641c9" : "#fff"}
                stroke={n <= step ? "#5641c9" : "#b0a9db"}
                strokeWidth="1.6"
              />
              <text
                x={x}
                y={y + 6}
                fill={n <= step ? "white" : "#302572"}
                textAnchor="middle"
                fontSize="17"
                fontWeight="600"
              >
                {n}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="between">
        <div className="mono">
          [{Array.from({ length: step }, (_, i) => i + 1).join(", ")}]
        </div>
        <div className="row">
          <button
            aria-label="Previous node"
            disabled={!step}
            onClick={() => setStep(step - 1)}
          >
            <ChevronLeft size={17} />
          </button>
          <button
            aria-label={step === 7 ? "Restart" : "Next node"}
            onClick={() => setStep((step + 1) % 8)}
          >
            {step === 7 ? <RotateCcw size={16} /> : <ChevronRight size={17} />}
          </button>
        </div>
      </div>
    </div>
  );
}
export default function Home() {
  const { data, error, reload } = useData<Problem[]>("problems"),
    { user } = useAuth();
  return (
    <>
      <section className="hero">
        <div>
          <h1>
            {user ? (
              <>
                Welcome back,
                <br />
                <em>{user.username}.</em>
              </>
            ) : (
              <>
                Sharpen your
                <br />
                <em>coding skills.</em>
              </>
            )}
          </h1>
          <p>
            {user
              ? `You’ve solved ${data?.filter((p) => p.solved).length ?? 0} of ${data?.length ?? 6} problems. Pick up where you left off.`
              : "Solve algorithm problems, test your code, and compete in a new challenge every week."}
          </p>
          <div className="row">
            <Link to="/problems" className="primary">
              Start practicing <ArrowRight size={17} />
            </Link>
            <Link to="/contests" className="secondary">
              Weekly contest <ArrowUpRight size={16} />
            </Link>
          </div>
        </div>
        <Traversal />
      </section>
      <div className="between heading">
        <h2>Practice problems</h2>
        <Link to="/problems" className="accent row">
          View all <ArrowRight size={16} />
        </Link>
      </div>
      {data ? (
        <ProblemList items={data.slice(0, 4)} refresh={reload} />
      ) : (
        error || "Loading…"
      )}
    </>
  );
}
