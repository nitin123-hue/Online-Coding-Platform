import { Link } from "react-router-dom";
import { useState } from "react";
import { api, useAuth, useAction, useData } from "../api";
interface Post {
  id: string;
  username: string;
  title: string;
  body: string;
  parent: string | null;
  created: number;
}
function Composer({ parent, done }: { parent?: string; done: () => void }) {
  const { busy, error, act } = useAction();
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        act(async () => {
          await api("posts", {
            ...Object.fromEntries(new FormData(form)),
            parent,
          });
          form.reset();
          done();
        });
      }}
    >
      {!parent && (
        <input
          placeholder="Thread title"
          aria-label="Thread title"
          name="title"
          required
          maxLength={120}
        />
      )}
      <textarea
        required
        name="body"
        aria-label="Message"
        placeholder={parent ? "Write a reply" : "What are you working on?"}
        maxLength={3000}
        rows={3}
      />
      {error && <div role="alert">{error}</div>}
      <button className="primary" disabled={busy}>
        {parent ? "Reply" : "Publish"}
      </button>
    </form>
  );
}
function Message({ post }: { post: Post }) {
  return (
    <div>
      <small>
        {post.username} · {new Date(post.created * 1000).toLocaleString()}
      </small>
      <p className="message">{post.body}</p>
    </div>
  );
}
export default function Discussions() {
  const { user } = useAuth(),
    { data, error, reload } = useData<Post[]>("posts"),
    [compose, toggle] = useState(false);
  return (
    <div className="narrow stack">
      <div className="between">
        <h1>Discussions</h1>
        {user ? (
          <button className="primary" onClick={() => toggle(!compose)}>
            {compose ? "Cancel" : "New thread"}
          </button>
        ) : (
          <Link className="accent" to="/login?next=/discussions">
            Log in to post
          </Link>
        )}
      </div>
      {compose && (
        <Composer
          done={() => {
            toggle(false);
            reload();
          }}
        />
      )}
      {error ||
        (!data
          ? "Loading…"
          : !data.length
            ? "Start the first discussion."
            : data
                .filter((p) => !p.parent)
                .map((p) => {
                  const replies = data
                    .filter((r) => r.parent === p.id)
                    .reverse();
                  return (
                    <article key={p.id} className="panel pad stack">
                      <h2>{p.title}</h2>
                      <Message post={p} />
                      <details>
                        <summary>Replies ({replies.length})</summary>
                        <div className="stack pad">
                          {replies.map((r) => (
                            <Message post={r} key={r.id} />
                          ))}
                          {user && <Composer parent={p.id} done={reload} />}
                        </div>
                      </details>
                    </article>
                  );
                }))}
    </div>
  );
}
