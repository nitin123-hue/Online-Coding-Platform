# Online Coding Platform

[Frontend](./src) · [Backend](./server) · [Tests](./tests) · [Run locally](#windows-quick-start) · [Download the project ZIP](./online%20coding%20platform.zip?raw=true)

I built **CodePlatform** so learners can write a solution, see why it fails and try again without leaving the browser. The platform has six algorithm problems, a Monaco code editor, automated grading and weekly contests.

## How a submission works

Try **Two Sum** with a target of `9` and the numbers `2 7 11 15`. The expected answer is `0 1` because the first two values add up to nine.

1. **Write** a solution in the [browser editor](./src/components/Workspace.tsx). The browser saves drafts locally.
2. **Run** the two examples. The [problem page](./src/pages/ProblemDetail.tsx) shows the expected output alongside the program’s output.
3. **Submit** to check seven cases. The [grading service](./server/judge.py) checks the two examples, four fixed edge cases and one [generated case](./server/cases.py). One edge case uses two copies of `3` to check whether the solution handles duplicate values.
4. **Review** the result in [submission history](./src/pages/Profile.tsx). The [FastAPI backend](./server/main.py) records each submission and counts each distinct problem solved during a contest once.

## What I built

| Feature | How it works |
| --- | --- |
| [Problem library](./src/pages/Problems.tsx) | Browse [six problems](./server/problems.py) covering arrays, trees, graphs, stacks, dynamic programming and sorting. |
| [Code execution](./server/judge.py) | JavaScript runs locally through QuickJS in WebAssembly. Configuring Judge0 enables remote execution for JavaScript, Python, C++ and Java. |
| [Hints](./src/pages/ProblemDetail.tsx) | The guide finds relevant notes for a question. An optional language model can turn the notes into a short hint. |
| [Contests](./src/pages/Contests.tsx) and [rankings](./src/pages/Leaderboard.tsx) | Join a weekly round or track progress on the overall leaderboard. |
| [Discussions](./src/pages/Discussions.tsx) | Post questions and reply to other learners. |

The frontend uses **React and TypeScript**. The **Python and FastAPI** backend stores accounts, submissions and contest results in [SQLite or PostgreSQL](./server/storage.py).

Windows quick start
-------------------

Install Python 3.12 and Node.js 22.12 or newer with npm. Clone this repository or extract the project ZIP. Open the folder containing this README and `package.json` in VS Code. In PowerShell, run the following command.

```powershell
.\run.cmd
```

The launcher creates a virtual environment, installs dependencies, builds the frontend and starts FastAPI. Internet access is needed for installation. Open [CodePlatform](http://127.0.0.1:8000) when startup completes. Stop the server with Ctrl+C. To start again without reinstalling or rebuilding, run the following command from the same folder.

```powershell
.\.venv\Scripts\python.exe -m uvicorn server.main:app --host 127.0.0.1 --port 8000
```

If port 8000 is busy, change the port in that command and in the browser address. If npm cannot find package.json, check the folder with Get-ChildItem. Run the launcher again after changing dependencies or frontend code.

First submission
----------------

Create an account, open Two Sum and choose JavaScript. The editor expects a synchronous solve(input) function. The first line of the input is the target and the second line contains the array. Return a string with the two positions separated by a space. Run checks the examples. Submit saves the result to your profile. Drafts remain in the browser on that device, including after logout.

Each weekly contest starts Monday at 00:00 UTC. Join before submitting. A distinct problem solved during the round earns one point, even if you solved it in a previous week. The overall leaderboard counts unique accepted problems. The profile shows the latest 30 submissions. Discussions show the 50 newest threads and their replies.

Development
-----------

Use Python 3.12 and Node.js 22.12 or newer. From the project directory, install dependencies and start the backend.

```sh
python -m venv .venv
```

Activate the environment with .\.venv\Scripts\Activate.ps1 on Windows or source .venv/bin/activate on macOS and Linux. The launcher does not require manual activation.

```sh
python -m pip install -r requirements.txt
npm ci
python -m uvicorn server.main:app --reload
```

In a second terminal run npm run dev and open the address printed by Vite. The development proxy sends /api requests to port 8000. The interactive API reference is at /docs. Browser writes use a session cookie and the X-CodePlatform header with value 1.

```sh
npm run lint
npm run build
python -m unittest discover -s tests -v
```

The tests use temporary SQLite storage and simulated external providers. To exercise PostgreSQL, set TEST_DATABASE_URL to an empty disposable database. The test creates tables and records there. Keep it separate from application data.

Configuration
-------------

The default setup uses a local practice.db file, a temporary signing secret and JavaScript execution through QuickJS in WebAssembly. Each test runs in a fresh context with a 16 MiB heap limit and a 700 ms interrupt deadline. The process has a seven-second timeout. Use this mode for local development only.

Copy .env.example to .env for optional configuration. Restart FastAPI after changes. Never commit .env, database files or API credentials.

| Setting | Purpose |
| --- | --- |
| DATABASE_URL | PostgreSQL connection URI. The database must exist. Tables are created on startup. Switching databases does not migrate existing records. |
| JWT_SECRET | Private random signing key. Without one, restarting the backend signs everyone out. Sessions expire after 24 hours and logout revokes the current session. |
| JUDGE0_URL | Base URL of a Judge0 deployment supporting batch submissions, base64 input and polling. Omit the /submissions path. When set, all execution goes to this provider and requires login. |
| JUDGE0_KEY and JUDGE0_HOST | Use a key alone for X-Auth-Token. For RapidAPI, set both the key and the provider hostname. |
| JUDGE0_IDS | Map of enabled languages to the IDs on your service. Check its /languages response. Supported keys are javascript, python, cpp and java. JavaScript runs under Node.js. The other languages read stdin and write stdout. |
| LLM_URL, LLM_MODEL and LLM_KEY | Optional full chat completions endpoint, model and bearer credential. Without a URL and model, hints come from local notes. With both enabled, the server sends the question and relevant problem notes to the provider. It excludes the editor contents and hidden cases. |
| PRODUCTION | Set to true behind HTTPS to enable secure cookies and require a configured judge and a signing secret of at least 32 characters. |

Publishing
----------

The source can be hosted on GitHub. Running the full service requires a Python server. A static host alone cannot provide authentication, grading or storage.

Build with npm ci and npm run build, then install requirements.txt and serve server.main:app with Uvicorn. Deploy the dist and server directories together. Put the service behind HTTPS, set PRODUCTION=true, configure a persistent database and use an isolated Judge0 service with network access disabled for submissions. Generate a signing secret privately with python -c "import secrets; print(secrets.token_urlsafe(48))".

Before opening public registration, configure request size limits, shared rate limiting, provider spending limits, database backups and moderation for user posts. The included throttles are per process. Usernames, rankings and posts are public. Registration does not verify email ownership or implement password recovery. Evaluate provider retention terms before sending submissions or questions. Fixed test cases are visible to readers of the source, so use private test banks for high-stakes contests.
