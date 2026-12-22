import { ReactNode, useState } from "react";
import { Auth, User, useData } from "../api";
export function AuthProvider({ children }: { children: ReactNode }) {
  const { data, error, reload } = useData<User | null>("me");
  const [changed, setUser] = useState<User | null | undefined>();
  const user = changed === undefined ? data : changed;
  if (error)
    return (
      <main>
        <h2>Server unavailable</h2>
        <p>Start the FastAPI server and try again.</p>
        <button className="primary" onClick={reload}>
          Retry
        </button>
      </main>
    );
  if (user === undefined) return <main>Loading…</main>;
  return (
    <Auth.Provider value={{ user, setUser }}>
      <div key={user?.username || ""}>{children}</div>
    </Auth.Provider>
  );
}
