# Local SQL Lab — Level 1

An interactive, browser-only lesson on authentication-bypass basics. Select a dialect (MySQL, PostgreSQL, Microsoft SQL Server, or SQLite) and one of five difficulty modes, inspect the illustrative query, try a fictional payload, reveal progressive hints, and compare the result with a parameterized-query example.

## Safety and architecture

- The evaluator is a deterministic mock in `engine.js`; it does not execute SQL or connect to any database.
- The app makes no network requests and uses no real credentials. The displayed account and password are fictional in-memory fixtures.
- Completed dialect/mode combinations are stored only in this browser's `localStorage`.
- Use fictional inputs only. The query inspector displays input literally as an educational illustration.

## Run locally

Serve this folder with any static HTTP server, for example:

```powershell
python -m http.server 8000
```

Then open <http://localhost:8000>.

## Run the deterministic tests

Requires Node.js with the built-in test runner:

```powershell
node --test tests/engine.test.js
```

The tests cover a successful example payload and rejection of ordinary invalid credentials for all four dialects and all five modes, plus dialect placeholders and mode-four filter feedback.
