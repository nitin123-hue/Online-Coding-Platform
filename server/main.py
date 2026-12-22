import hashlib, os, re, time, secrets, datetime as dt
from collections import defaultdict, deque
from threading import Lock
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, ConfigDict
import jwt, httpx
from .storage import root, connect, setup
from .problems import problems
from .cases import extra_case
from .judge import evaluate, languages, url

production = os.getenv("PRODUCTION") == "true"
secret = os.getenv("JWT_SECRET") or secrets.token_urlsafe(48)
if production and (len(os.getenv("JWT_SECRET", "")) < 32 or not url):
    raise RuntimeError(
        "Production requires a JWT_SECRET of at least 32 characters and JUDGE0_URL"
    )
llm = os.getenv("LLM_URL") and os.getenv("LLM_MODEL")
limits = defaultdict(deque)
lock = Lock()


def throttle(key, count):
    now = time.monotonic()
    with lock:
        if len(limits) > 5000:
            for k in list(limits):
                if not limits[k] or limits[k][-1] < now - 60:
                    del limits[k]
        hits = limits[key]
        while hits and hits[0] < now - 60:
            hits.popleft()
        if len(hits) >= count:
            raise HTTPException(429, "Too many requests. Wait a minute and retry.")
        hits.append(now)


@asynccontextmanager
async def lifespan(app):
    setup()
    yield


app = FastAPI(title="CodePlatform", lifespan=lifespan)


@app.middleware("http")
async def guard(request: Request, call_next):
    if request.method not in ("GET", "HEAD", "OPTIONS"):
        if (
            request.headers.get("x-codeplatform") != "1"
            or request.headers.get("sec-fetch-site") == "cross-site"
        ):
            return JSONResponse({"detail": "Invalid request origin"}, 403)
        if int(request.headers.get("content-length", "0")) > 180000:
            return JSONResponse({"detail": "Request too large"}, 413)
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    if request.url.path.startswith("/api"):
        response.headers["Cache-Control"] = "no-store"
    return response


def identity(req, required=True):
    try:
        claims = jwt.decode(
            req.cookies.get("session", ""),
            secret,
            algorithms=["HS256"],
            options={"require": ["sub", "exp", "jti"]},
        )
        with connect() as db:
            user = db.one(
                "SELECT u.id,u.username,u.email,s.id AS sid FROM sessions s JOIN users u ON u.id=s.uid WHERE s.id=? AND u.id=? AND s.expires>?",
                claims["jti"],
                claims["sub"],
                int(time.time()),
            )
            if user:
                return user
    except jwt.InvalidTokenError:
        pass
    if required:
        raise HTTPException(401, "Sign in to continue.")


def password(value, salt):
    return hashlib.scrypt(
        value.encode(), salt=salt.encode(), n=32768, r=8, p=3, maxmem=67108864
    ).hex()


class Credentials(BaseModel):
    email: str = Field(max_length=254)
    password: str = Field(min_length=8, max_length=128)


class Registration(Credentials):
    username: str = Field(pattern="^[a-zA-Z0-9_]{3,20}$")


def authenticate(data, req, response):
    throttle(("auth", req.client.host), 12)
    email = data.email.strip().lower()
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        raise HTTPException(422, "Enter a valid email.")
    with connect() as db:
        if isinstance(data, Registration):
            salt = secrets.token_hex(16)
            token = salt + "." + password(data.password, salt)
            if not db.query(
                "INSERT INTO users VALUES(?,?,?,?) ON CONFLICT DO NOTHING",
                secrets.token_hex(16),
                data.username.lower(),
                email,
                token,
            ).rowcount:
                raise HTTPException(409, "Email or username already in use.")
        user = db.one("SELECT * FROM users WHERE email=?", email)
        if not isinstance(data, Registration):
            salt, digest = user["password"].split(".") if user else ("missing", "")
            if not secrets.compare_digest(password(data.password, salt), digest):
                raise HTTPException(401, "Invalid email or password.")
        sid = secrets.token_hex(24)
        now = int(time.time())
        db.query("DELETE FROM sessions WHERE expires<=?", now)
        db.query("INSERT INTO sessions VALUES(?,?,?)", sid, user["id"], now + 86400)
        token = jwt.encode(
            dict(sub=user["id"], exp=now + 86400, jti=sid), secret, algorithm="HS256"
        )
        response.set_cookie(
            "session",
            token,
            max_age=86400,
            httponly=True,
            samesite="lax",
            secure=production,
        )
        return dict(username=user["username"], email=email)


@app.post("/api/signup")
def signup(data: Registration, request: Request, response: Response):
    return authenticate(data, request, response)


@app.post("/api/login")
def login(data: Credentials, request: Request, response: Response):
    return authenticate(data, request, response)


@app.post("/api/logout")
def logout(request: Request, response: Response):
    user = identity(request, False)
    if user:
        with connect() as db:
            db.query("DELETE FROM sessions WHERE id=?", user["sid"])
    response.delete_cookie("session")
    return {}


@app.get("/api/me")
def me(request: Request):
    u = identity(request, False)
    return dict(username=u["username"], email=u["email"]) if u else None


def basic(pid):
    p = problems.get(pid)
    if not p:
        raise HTTPException(404, "Problem not found")
    return dict(id=pid, title=p["title"], difficulty=p["difficulty"], tags=p["tags"])


@app.get("/api/problems")
def catalogue(request: Request):
    u = identity(request, False)
    uid = u["id"] if u else ""
    with connect() as db:
        solved = {
            r["pid"]
            for r in db.all(
                "SELECT DISTINCT pid FROM attempts WHERE uid=? AND passed=1", uid
            )
        }
        stars = {r["pid"] for r in db.all("SELECT pid FROM stars WHERE uid=?", uid)}
        counts = {
            r["pid"]: r["n"]
            for r in db.all(
                "SELECT pid,COUNT(DISTINCT uid) AS n FROM attempts WHERE passed=1 GROUP BY pid"
            )
        }
    return [
        dict(
            **basic(pid),
            solved=pid in solved,
            saved=pid in stars,
            count=counts.get(pid, 0)
        )
        for pid in problems
    ]


@app.get("/api/problems/{pid}")
def detail(pid: str):
    card = basic(pid)
    p = problems[pid]
    return dict(
        **card,
        description=p["description"],
        format=p["format"],
        examples=p["cases"][:2],
        hints=p["hints"],
        languages=languages,
        assistant=bool(llm),
        external=bool(url)
    )


@app.put("/api/problems/{pid}/save")
def save(pid: str, request: Request, saved: bool):
    u = identity(request)
    basic(pid)
    with connect() as db:
        db.query(
            (
                "INSERT INTO stars VALUES(?,?) ON CONFLICT DO NOTHING"
                if saved
                else "DELETE FROM stars WHERE uid=? AND pid=?"
            ),
            u["id"],
            pid,
        )
    return {"saved": saved}


def contest():
    today = dt.datetime.now(dt.timezone.utc).date()
    start = today - dt.timedelta(days=today.weekday())
    offset = (start.toordinal() // 7) % 6
    return start.isoformat(), [str((offset + i) % 6 + 1) for i in (0, 2, 3)]


class Solution(BaseModel):
    code: str = Field(min_length=1, max_length=30000)
    language: str
    submit: bool = False


@app.post("/api/problems/{pid}/run")
def run(pid: str, data: Solution, request: Request):
    basic(pid)
    user = identity(request, data.submit or bool(url))
    throttle(("run", user["id"] if user else request.client.host), 15)
    week, ids = contest()
    uid = user["id"] if user else ""
    with connect() as db:
        entered = (
            data.submit
            and pid in ids
            and db.one("SELECT uid FROM entries WHERE uid=? AND week=?", uid, week)
        )
    cases = problems[pid]["cases"]
    results = evaluate(
        data.language,
        data.code,
        cases + [extra_case(pid)] if data.submit else cases[:2],
    )
    passed = all(r["passed"] for r in results)
    if data.submit:
        with connect() as db:
            db.query(
                "INSERT INTO attempts VALUES(?,?,?,?,?,?,?,?)",
                secrets.token_hex(16),
                uid,
                pid,
                data.language,
                data.code,
                int(passed),
                int(time.time()),
                week if entered else None,
            )
    return dict(results=results, passed=passed)


@app.get("/api/history")
def history(request: Request):
    u = identity(request)
    with connect() as db:
        return db.all(
            "SELECT id,pid,lang,code,passed,created FROM attempts WHERE uid=? ORDER BY created DESC LIMIT 30",
            u["id"],
        )


def ranks(db, week=None):
    if week:
        return db.all(
            "SELECT u.username,COUNT(DISTINCT a.pid) AS score FROM entries e JOIN users u ON u.id=e.uid LEFT JOIN attempts a ON a.uid=e.uid AND a.week=e.week AND a.passed=1 WHERE e.week=? GROUP BY u.username ORDER BY score DESC,u.username LIMIT 100",
            week,
        )
    return db.all(
        "SELECT u.username,COUNT(DISTINCT a.pid) AS score FROM attempts a JOIN users u ON a.uid=u.id WHERE a.passed=1 GROUP BY u.username ORDER BY score DESC,u.username LIMIT 100"
    )


@app.get("/api/leaderboard")
def leaderboard():
    with connect() as db:
        return ranks(db)


@app.get("/api/contest")
def current(request: Request):
    u = identity(request, False)
    week, ids = contest()
    with connect() as db:
        uid = u["id"] if u else ""
        joined = bool(
            db.one("SELECT uid FROM entries WHERE uid=? AND week=?", uid, week)
        )
        solved = {
            r["pid"]
            for r in db.all(
                "SELECT pid FROM attempts WHERE uid=? AND week=? AND passed=1",
                uid,
                week,
            )
        }
        return dict(
            week=week,
            joined=joined,
            problems=[dict(**basic(i), solved=i in solved) for i in ids],
            ranks=ranks(db, week),
        )


@app.post("/api/contest")
def join(request: Request):
    u = identity(request)
    with connect() as db:
        db.query(
            "INSERT INTO entries VALUES(?,?) ON CONFLICT DO NOTHING",
            u["id"],
            contest()[0],
        )
    return {}


class Post(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    title: str = Field(default="", max_length=120)
    body: str = Field(min_length=1, max_length=3000)
    parent: str | None = None


@app.post("/api/posts")
def publish(data: Post, request: Request):
    u = identity(request)
    throttle(("post", u["id"]), 8)
    with connect() as db:
        if data.parent is not None:
            if not db.one(
                "SELECT id FROM posts WHERE id=? AND parent IS NULL", data.parent
            ):
                raise HTTPException(404, "Thread not found.")
        elif not data.title:
            raise HTTPException(422, "Add a title.")
        db.query(
            "INSERT INTO posts VALUES(?,?,?,?,?,?)",
            secrets.token_hex(16),
            u["id"],
            data.parent,
            data.title,
            data.body,
            int(time.time()),
        )
    return {}


@app.get("/api/posts")
def posts():
    with connect() as db:
        return db.all(
            "WITH threads AS (SELECT id FROM posts WHERE parent IS NULL ORDER BY created DESC,id LIMIT 50) SELECT p.id,p.title,p.body,p.parent,p.created,u.username FROM posts p JOIN users u ON u.id=p.uid WHERE p.id IN (SELECT id FROM threads) OR p.parent IN (SELECT id FROM threads) ORDER BY p.created DESC,p.id"
        )


class Question(BaseModel):
    question: str = Field(min_length=1, max_length=500)


@app.post("/api/problems/{pid}/guide")
def guide(pid: str, data: Question, request: Request):
    basic(pid)
    u = identity(request)
    throttle(("guide", u["id"]), 8)
    p = problems[pid]

    def words(s):
        return set(re.findall(r"[a-z]{3,}", s.lower())) - set(
            "the and for this how what can with from".split()
        )

    query = words(data.question)
    matches = sorted(
        p["hints"] + [p["format"]], key=lambda h: len(words(h) & query), reverse=True
    )[:2]
    if not llm:
        return dict(answer=" ".join(matches))
    headers = {}
    if os.getenv("LLM_KEY"):
        headers["Authorization"] = "Bearer " + os.environ["LLM_KEY"]
    context = "\n".join([p["title"], p["description"], *matches])
    messages = [
        dict(
            role="system",
            content="Give a brief coding hint based on the notes below. Do not give complete code. Stay on this problem.\n"
            + context,
        ),
        dict(role="user", content=data.question),
    ]
    try:
        result = (
            httpx.post(
                os.environ["LLM_URL"],
                headers=headers,
                json=dict(model=llm, messages=messages, max_tokens=250),
                timeout=20,
            )
            .raise_for_status()
            .json()
        )
        answer = result["choices"][0]["message"]["content"]
        if not isinstance(answer, str) or not answer.strip():
            raise ValueError()
        return dict(answer=answer)
    except (ValueError, KeyError, IndexError, TypeError, httpx.HTTPError):
        raise HTTPException(503, "Guide unavailable. Try the written hints.")


if (root / "dist").exists():
    app.mount("/assets", StaticFiles(directory=root / "dist/assets"), name="assets")

    @app.get("/{path:path}")
    def frontend(path: str):
        if path.startswith("api/"):
            raise HTTPException(404, "Endpoint not found")
        return FileResponse(root / "dist/index.html")
