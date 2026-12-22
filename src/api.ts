import {
  useCallback,
  useEffect,
  useState,
  createContext,
  useContext,
} from "react";
export interface User {
  username: string;
  email: string;
}
export interface Problem {
  id: string;
  title: string;
  difficulty: string;
  tags: string[];
  solved: boolean;
  saved: boolean;
  count: number;
}
export interface Rank {
  username: string;
  score: number;
}
export interface Attempt {
  id: string;
  pid: string;
  lang: string;
  code: string;
  passed: number;
  created: number;
}
export const Auth = createContext<{
  user: User | null;
  setUser: (user: User | null) => void;
}>({ user: null, setUser: () => {} });
export const useAuth = () => useContext(Auth);
export async function api<T>(
  path: string,
  body?: unknown,
  method = body === undefined ? "GET" : "POST",
): Promise<T> {
  const res = await fetch("/api/" + path, {
    method,
    headers: { "Content-Type": "application/json", "X-CodePlatform": "1" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => undefined);
  if (!res.ok || data === undefined)
    throw Error(
      typeof data?.detail === "string"
        ? data.detail
        : data?.detail?.[0]?.msg ||
            "Could not reach the API. Check the server.",
    );
  return data;
}
export function useData<T>(path: string) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  const [rev, setRev] = useState(0);
  const reload = useCallback(() => setRev((v) => v + 1), []);
  useEffect(() => {
    let active = true;
    setError("");
    api<T>(path)
      .then((v) => {
        if (active) setData(v);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [path, rev]);
  return { data, error, reload };
}
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function act(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, act };
}
