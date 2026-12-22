import os, subprocess, json, base64, time
from pathlib import Path
from threading import BoundedSemaphore
import httpx
from fastapi import HTTPException

url = os.getenv("JUDGE0_URL", "").rstrip("/")
ids = json.loads(
    os.getenv("JUDGE0_IDS") or '{"javascript":63,"python":71,"cpp":54,"java":62}'
)
languages = list(ids) if url else ["javascript"]
slots = BoundedSemaphore(3)


def local(code, inputs):
    try:
        proc = subprocess.run(
            ["node", str(Path(__file__).with_name("runner.mjs"))],
            input=json.dumps(dict(code=code, inputs=inputs)),
            text=True,
            encoding="utf8",
            capture_output=True,
            timeout=7,
            check=True,
            env={
                k: v
                for k, v in os.environ.items()
                if k.upper() in ("PATH", "SYSTEMROOT", "TEMP", "TMP", "WINDIR")
            },
        )
        return json.loads(proc.stdout)
    except (subprocess.SubprocessError, OSError, ValueError):
        raise HTTPException(
            503, "Execution stopped. Check the Node installation and resource limits."
        )


def encode(s):
    return base64.b64encode(s.encode()).decode()


def decode(s):
    return base64.b64decode(s or "").decode(errors="replace")


def remote(language, code, inputs):
    headers = {}
    key = os.getenv("JUDGE0_KEY")
    host = os.getenv("JUDGE0_HOST")
    if host:
        headers["X-RapidAPI-Host"] = host
    if key:
        headers["X-RapidAPI-Key" if host else "X-Auth-Token"] = key
    if language == "javascript":
        code += '\n;process.stdout.write(String(solve(require("fs").readFileSync(0,"utf8"))));'
    submissions = [
        dict(
            language_id=ids[language],
            source_code=encode(code),
            stdin=encode(s),
            cpu_time_limit=2,
            wall_time_limit=5,
            memory_limit=262144,
            enable_network=False,
            max_file_size=2048,
        )
        for s in inputs
    ]
    try:
        with httpx.Client(timeout=10, headers=headers) as client:
            endpoint = url + "/submissions/batch"
            created = (
                client.post(
                    endpoint,
                    params={"base64_encoded": "true"},
                    json={"submissions": submissions},
                )
                .raise_for_status()
                .json()
            )
            tokens = [r["token"] for r in created]
            if len(tokens) != len(inputs):
                raise ValueError()
            for _ in range(25):
                time.sleep(0.75)
                rows = (
                    client.get(
                        endpoint,
                        params={
                            "tokens": ",".join(tokens),
                            "base64_encoded": "true",
                            "fields": "token,status,stdout,stderr,compile_output",
                        },
                    )
                    .raise_for_status()
                    .json()["submissions"]
                )
                by_token = {r["token"]: r for r in rows if r}
                if all(
                    t in by_token and by_token[t]["status"]["id"] > 2 for t in tokens
                ):
                    results = []
                    for token in tokens:
                        r = by_token[token]
                        if r["status"]["id"] == 3:
                            results.append({"output": decode(r.get("stdout"))})
                        else:
                            results.append(
                                {
                                    "error": decode(
                                        r.get("compile_output") or r.get("stderr")
                                    )[:600]
                                    or r["status"]["description"]
                                }
                            )
                    return results
    except (httpx.HTTPError, KeyError, ValueError, TypeError):
        raise HTTPException(
            503, "Judge unavailable. Check the endpoint, credentials and language IDs."
        )
    raise HTTPException(504, "Judge timed out. Try again later.")


def evaluate(language, code, cases):
    if language not in languages:
        raise HTTPException(400, "Language unavailable")
    if not slots.acquire(False):
        raise HTTPException(429, "Judge busy. Try again shortly.")
    try:
        inputs = [case[0] for case in cases]
        rows = remote(language, code, inputs) if url else local(code, inputs)
    finally:
        slots.release()
    results = []
    for i, ((data, expected), row) in enumerate(zip(cases, rows, strict=True)):
        passed = "output" in row and row["output"].split() == expected.split()
        item = dict(passed=passed)
        if i < 2:
            item.update(
                input=data,
                expected=expected,
                output=row.get("output", "")[:1500],
                error=row.get("error"),
            )
        results.append(item)
    return results
