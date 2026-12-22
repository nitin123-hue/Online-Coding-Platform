import os, sqlite3
from contextlib import contextmanager
from pathlib import Path
from dotenv import load_dotenv

root = Path(__file__).resolve().parents[1]
load_dotenv(root / ".env")
url = os.getenv("DATABASE_URL")
path = os.getenv("SQLITE_PATH") or root / "practice.db"


class Store:
    def __init__(self, con):
        self.con = con

    def query(self, sql, *args):
        return self.con.execute(sql.replace("?", "%s") if url else sql, args)

    def all(self, sql, *args):
        return [dict(row) for row in self.query(sql, *args).fetchall()]

    def one(self, sql, *args):
        row = self.query(sql, *args).fetchone()
        return dict(row) if row else None


@contextmanager
def connect():
    if url:
        import psycopg
        from psycopg.rows import dict_row

        con = psycopg.connect(url, row_factory=dict_row)
    else:
        con = sqlite3.connect(path, timeout=10)
        con.row_factory = sqlite3.Row
        con.execute("PRAGMA foreign_keys=ON")
    try:
        with con:
            yield Store(con)
    finally:
        con.close()


def setup():
    with connect() as db:
        for table in [
            "users(id TEXT PRIMARY KEY, username TEXT UNIQUE, email TEXT UNIQUE, password TEXT)",
            "sessions(id TEXT PRIMARY KEY, uid TEXT REFERENCES users(id), expires BIGINT)",
            "attempts(id TEXT PRIMARY KEY, uid TEXT REFERENCES users(id), pid TEXT, lang TEXT, code TEXT, passed INTEGER, created BIGINT, week TEXT)",
            "entries(uid TEXT REFERENCES users(id), week TEXT, PRIMARY KEY(uid,week))",
            "posts(id TEXT PRIMARY KEY, uid TEXT REFERENCES users(id), parent TEXT REFERENCES posts(id), title TEXT, body TEXT, created BIGINT)",
            "stars(uid TEXT REFERENCES users(id),pid TEXT,PRIMARY KEY(uid,pid))",
        ]:
            db.query("CREATE TABLE IF NOT EXISTS " + table)
        db.query("CREATE INDEX IF NOT EXISTS attempts_user ON attempts(uid,pid,passed)")
