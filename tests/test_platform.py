import os, unittest, tempfile
from fastapi.testclient import TestClient

folder = tempfile.TemporaryDirectory()
os.environ.update(
    SQLITE_PATH=folder.name + "/test.db",
    DATABASE_URL=os.getenv("TEST_DATABASE_URL", ""),
    PRODUCTION="false",
    JUDGE0_URL="",
    LLM_URL="",
    LLM_MODEL="",
    JUDGE0_IDS="",
)
from server.main import app
from server.judge import evaluate
from server.problems import problems
from server.cases import extra_case

solutions = [
    r"""function solve(s){
 const [t,...a]=s.split(/\s+/).map(Number),seen=new Map();
 for(const [i,x] of a.entries()){
  if(seen.has(t-x))return seen.get(t-x)+" "+i;
  seen.set(x,i);
 }
}""",
    r"""function solve(s){
 const a=s.split(" "),root={v:a.shift()},q=[root],out=[];
 if(root.v==="N")return "EMPTY";
 while(a.length){
  const node=q.shift();
  for(const side of ["left","right"]){
    const v=a.shift();
    if(v&&v!=="N")q.push(node[side]={v});
  }
 }
 function visit(n){if(n){visit(n.left);out.push(n.v);visit(n.right)}}
 visit(root);return out.join(" ");
}""",
    r"""function solve(s){
 let best=-Infinity,sum=0;
 for(const v of s.split(" ").map(Number)){sum=Math.max(v,sum+v);best=Math.max(best,sum)}
 return best;
}""",
    r"""function solve(s){
 const [[n],...edges]=s.split("\n").map(r=>r.split(" ").map(Number));
 const d=Array(n).fill(Infinity);d[0]=0;
 for(let k=1;k<n;k++)for(const [i,j,w] of edges)d[j]=Math.min(d[j],d[i]+w);
 return isFinite(d[n-1])?d[n-1]:-1;
}""",
    r"""function solve(s){
 while(/\(\)|\[\]|\{\}/.test(s))s=s.replace(/\(\)|\[\]|\{\}/g,"");
 return s?"NO":"YES";
}""",
    """function solve(s){return s.split(" ").map(Number).sort((a,b)=>a-b).join(" ")}""",
]


class Platform(unittest.TestCase):
    def test_solutions(self):
        for pid, p in problems.items():
            with self.subTest(problem=pid):
                rows = evaluate(
                    "javascript",
                    solutions[int(pid) - 1],
                    p["cases"] + [extra_case(pid)],
                )
                self.assertTrue(all(r["passed"] for r in rows), rows)
                self.assertEqual(rows[-1], {"passed": True})

    def test_wrong(self):
        rows = evaluate(
            "javascript", 'function solve(){return "0 1"}', problems["1"]["cases"]
        )
        self.assertFalse(all(r["passed"] for r in rows))

    def test_loop(self):
        rows = evaluate("javascript", "function solve(){while(true){}}", [("", "1")])
        self.assertIn("interrupted", rows[0]["error"])

    def test_account(self):
        with TestClient(app, headers={"X-CodePlatform": "1"}) as client:
            credentials = dict(
                email="practice@example.org", password="example-password"
            )
            self.assertEqual(client.get("/api/history").status_code, 401)
            self.assertEqual(
                client.post(
                    "/api/signup", json=dict(username="reader", **credentials)
                ).status_code,
                200,
            )
            cookie = client.cookies.get("session")
            self.assertEqual(client.post("/api/logout").status_code, 200)
            client.cookies.set("session", cookie)
            self.assertIsNone(client.get("/api/me").json())
            client.cookies.clear()
            self.assertEqual(
                client.post(
                    "/api/login", json=dict(credentials, password="incorrect")
                ).status_code,
                401,
            )
            self.assertEqual(
                client.post("/api/login", json=credentials).status_code, 200
            )
            client.post("/api/contest")
            pid = client.get("/api/contest").json()["problems"][0]["id"]
            client.put("/api/problems/1/save?saved=true")
            self.assertTrue(client.get("/api/problems").json()[0]["saved"])
            data = dict(
                language="javascript", code=solutions[int(pid) - 1], submit=True
            )
            for _ in range(2):
                verdict = client.post(f"/api/problems/{pid}/run", json=data).json()
                self.assertTrue(verdict["passed"])
            self.assertEqual(client.get("/api/leaderboard").json()[0]["score"], 1)
            self.assertEqual(client.get("/api/contest").json()["ranks"][0]["score"], 1)
            self.assertEqual(len(client.get("/api/history").json()), 2)
            client.post(
                "/api/posts", json=dict(title="Arrays", body="Where do I start?")
            )
            post = client.get("/api/posts").json()[0]
            client.post("/api/posts", json=dict(parent=post["id"], body="Try Two Sum"))
            self.assertEqual(len(client.get("/api/posts").json()), 2)
            self.assertIn(
                "map",
                client.post("/api/problems/1/guide", json=dict(question="map")).json()[
                    "answer"
                ],
            )
            client.post("/api/logout")
            client.post(
                "/api/signup",
                json=dict(
                    username="other", email="other@example.org", password="anothertest"
                ),
            )
            self.assertEqual(client.get("/api/history").json(), [])
            self.assertFalse(client.get("/api/problems").json()[0]["saved"])


if __name__ == "__main__":
    unittest.main()
