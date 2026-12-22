import { lazy, Suspense, useState, useEffect } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Play, RotateCcw } from "lucide-react";
import { api, Problem, useAuth, useAction, useData } from "../api";
const Workspace = lazy(() => import("../components/Workspace"));
interface Detail extends Problem {
  description: string;
  format: string;
  examples: string[][];
  hints: string[];
  languages: string[];
  assistant: boolean;
  external: boolean;
}
interface Result {
  passed: boolean;
  input?: string;
  output?: string;
  expected?: string;
  error?: string;
}
interface Verdict {
  passed: boolean;
  results: Result[];
}
const names: Record<string, string> = {
  javascript: "JavaScript",
  python: "Python",
  cpp: "C++",
  java: "Java",
};
const templates: Record<string, string> = {
  javascript: `function solve(input) {
    const lines = input.trim().split("\\n");
    return "";
}`,
  python: `import sys

def solve(data):
    lines = data.strip().splitlines()
    return ""

print(solve(sys.stdin.read()))`,
  cpp: `#include <iostream>
#include <string>
using namespace std;

int main() {
    string line;
    getline(cin, line);
    return 0;
}`,
  java: `import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner input = new Scanner(System.in);
    }
}`,
};
function Guide({ p }: { p: Detail }) {
  const [answer, set] = useState(""),
    { busy, error, act } = useAction(),
    { user } = useAuth();
  return (
    <>
      <ol>
        {p.hints.map((h) => (
          <li key={h}>{h}</li>
        ))}
      </ol>
      {user ? (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            const question = new FormData(e.currentTarget).get("question");
            act(async () => {
              set("");
              set(
                (
                  await api<{ answer: string }>("problems/" + p.id + "/guide", {
                    question,
                  })
                ).answer,
              );
            });
          }}
        >
          <input
            aria-label="Question"
            name="question"
            placeholder="Ask about an edge case"
            required
            maxLength={500}
          />
          <small>
            {p.assistant
              ? "Your question and relevant notes go to the configured model provider."
              : "Search this problem’s notes for a relevant hint."}
          </small>
          <button className="secondary" disabled={busy}>
            {busy ? "Looking up…" : "Get a hint"}
          </button>
          {error && <div role="alert">{error}</div>}
          <p>{answer}</p>
        </form>
      ) : (
        <Link className="accent" to={"/login?next=/problems/" + p.id}>
          Log in to search hints
        </Link>
      )}
    </>
  );
}
function EditorPane({ p }: { p: Detail }) {
  const { user } = useAuth(),
    navigate = useNavigate();
  const prefix =
    "draft:" + JSON.stringify([user?.username ?? null, p.id]) + ":";
  const keyForLanguage = "language:" + p.id;
  const last = sessionStorage.getItem(keyForLanguage);
  const [lang, select] = useState(
    last && p.languages.includes(last) ? last : p.languages[0],
  );
  const read = (key: string) =>
    localStorage.getItem(prefix + key) ??
    sessionStorage.getItem("pending:" + p.id + ":" + key) ??
    templates[key];
  const [code, setCode] = useState(() => read(lang));
  useEffect(() => {
    const pending = "pending:" + p.id + ":" + lang;
    if (user && sessionStorage.getItem(pending) !== null) {
      if (localStorage.getItem(prefix + lang) === null)
        localStorage.setItem(
          prefix + lang,
          sessionStorage.getItem(pending) ?? "",
        );
      sessionStorage.removeItem(pending);
    }
  }, [lang, p.id, prefix, user]);
  const [verdict, setVerdict] = useState<Verdict>(),
    [submitted, setMode] = useState(false);
  const { busy, error, act } = useAction();
  function change(s: string) {
    setCode(s);
    setVerdict(undefined);
    localStorage.setItem(prefix + lang, s);
  }
  function run(submit: boolean) {
    if ((submit || p.external) && !user) {
      sessionStorage.setItem("pending:" + p.id + ":" + lang, code);
      navigate("/login?next=/problems/" + p.id);
      return;
    }
    act(async () => {
      setMode(submit);
      setVerdict(undefined);
      setVerdict(
        await api<Verdict>("problems/" + p.id + "/run", {
          language: lang,
          code,
          submit,
        }),
      );
    });
  }
  return (
    <section className="panel editor">
      <div className="between toolbar">
        <select
          aria-label="Language"
          value={lang}
          disabled={busy}
          onChange={(e) => {
            const key = e.target.value;
            sessionStorage.setItem(keyForLanguage, key);
            select(key);
            setCode(read(key));
            setVerdict(undefined);
          }}
        >
          {p.languages.map((l) => (
            <option key={l} value={l}>
              {names[l]}
            </option>
          ))}
        </select>
        <button
          aria-label="Reset code"
          title="Reset code"
          className="icon"
          disabled={busy}
          onClick={() => {
            if (confirm("Replace this draft with the starter code?"))
              change(templates[lang]);
          }}
        >
          <RotateCcw size={17} />
        </button>
      </div>
      <div
        className="editorBody"
        ref={(el) => {
          if (el) el.inert = busy;
        }}
      >
        <Suspense fallback="Loading editor…">
          <Workspace code={code} lang={lang} change={change} />
        </Suspense>
      </div>
      <div className="between toolbar">
        <small>
          {lang === "javascript"
            ? "Return the output from solve(input)."
            : "Read stdin and print to stdout."}
        </small>
        <div className="row">
          <button
            className="secondary"
            disabled={busy || !code.trim()}
            onClick={() => run(false)}
          >
            <Play size={15} />
            Run
          </button>
          <button
            className="primary"
            disabled={busy || !code.trim()}
            onClick={() => run(true)}
          >
            Submit
          </button>
        </div>
      </div>
      <div className="pad stack" aria-live="polite">
        {busy ? (
          "Running tests…"
        ) : error ? (
          <div role="alert">{error}</div>
        ) : verdict ? (
          <>
            <strong className={verdict.passed ? "Easy" : "Hard"}>
              {verdict.passed
                ? submitted
                  ? "Accepted"
                  : "Examples passed"
                : "Tests failed"}{" "}
              · {verdict.results.filter((r) => r.passed).length}/
              {verdict.results.length}
            </strong>
            {verdict.results.map((r, i) =>
              r.input !== undefined ? (
                <details key={i} open={!r.passed}>
                  <summary>
                    Example {i + 1} · {r.passed ? "Passed" : "Failed"}
                  </summary>
                  <pre>
                    {r.error ||
                      "Expected: " +
                        r.expected +
                        "\nReceived: " +
                        (r.output || "(empty)")}
                  </pre>
                </details>
              ) : null,
            )}
          </>
        ) : (
          <small>
            Run checks the examples. Submit includes hidden tests and saves your
            result.
          </small>
        )}
      </div>
    </section>
  );
}
export default function ProblemDetail() {
  const { id } = useParams(),
    { data: p, error } = useData<Detail>("problems/" + id);
  const [hints, show] = useState(false);
  if (!p) return error || "Loading…";
  return (
    <>
      <Link className="row accent back" to="/problems">
        <ArrowLeft size={16} />
        Problems
      </Link>
      <div className="split">
        <section className="stack problemInfo">
          <h1>{p.title}</h1>
          <div className="row">
            <span className={p.difficulty}>{p.difficulty}</span>
            {p.tags.join(" · ")}
          </div>
          <div className="row tabs">
            {["Description", "Hints"].map((t, i) => (
              <button
                className={hints === !!i ? "accent" : ""}
                key={t}
                onClick={() => show(!!i)}
              >
                {t}
              </button>
            ))}
          </div>
          {hints ? (
            <Guide p={p} />
          ) : (
            <>
              <p>{p.description}</p>
              <strong>Input and output</strong>
              <p>{p.format}</p>
              {p.examples.map(([input, output], i) => (
                <div key={i}>
                  <strong>Example {i + 1}</strong>
                  <pre>{"Input\n" + input + "\n\nOutput\n" + output}</pre>
                </div>
              ))}
            </>
          )}
          <small>
            {p.external
              ? "Code and test inputs are sent to the configured Judge0 service."
              : "Local mode runs JavaScript. Configure Judge0 for Python, C++ and Java."}{" "}
            Drafts stay in this browser.
          </small>
        </section>
        <EditorPane p={p} />
      </div>
    </>
  );
}
