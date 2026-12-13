# CampQueue: patient registration and token queue for free medical camps

CampQueue is a MERN application that replaces the paper register and shouted token numbers at free medical camps run by NGOs.

**The problem.** At a typical one-day free medical camp, 200–500 people arrive in the first two hours. Volunteers write names in a notebook and hand out paper slips. Doctors at each desk have no idea who is next. Tokens get duplicated across desks, elderly patients who step out lose their place, and at the end of the day nobody knows how many people each department actually saw, which is the number the NGO needs for its report.

**What CampQueue does.** Front-desk volunteers register a patient in under 20 seconds and the system issues a department-specific token (`GM-12`, `E-4`). Each doctor's desk has a live queue with a **Call next** button. No-shows can be skipped and re-queued, and a dashboard shows how many patients each department registered, is serving and completed.

![Queue board](docs/screenshots/04-queue.png)

---

## Features

| Area | What it does |
|---|---|
| **Accounts** | JWT login and registration. The first account becomes **admin**; later ones are **volunteers**. Passwords are hashed with bcrypt. |
| **Camps** (admin) | Create camps with a date, location and list of departments. Move a camp through `upcoming → active → completed`. Delete an empty camp. |
| **Registration** | Patient form (name, age, gender, optional mobile, department, symptoms) with inline validation. Issues a token per department, e.g. `GM-4`. |
| **Queue board** | One column per department: **Call next** (lowest waiting token), **Done**, **No-show/Skip**, **Re-queue**. Refreshes every 10 seconds. |
| **Patients** | Search by name, phone or token number, filter by status and department, paginated. |
| **Dashboard** | Totals per status plus a stacked bar per department, computed with one MongoDB aggregation. |

### User workflows
1. **Admin** logs in → creates a camp with departments → clicks **Start camp** on the day.
2. **Front-desk volunteer** opens the camp → registers each patient → reads out the token shown on screen.
3. **Desk volunteer / doctor** opens the **Queue board** → **Call next** → **Done** when the consultation ends, or **No-show** if the patient isn't there.
4. **Admin** checks the **Dashboard** for the camp report → **Mark completed** closes registration.

---

## Tech stack

| Layer | Technology |
|---|---|
| Database | MongoDB with Mongoose 9 (schemas, validation, indexes, aggregation) |
| Backend | Node.js 22, Express 5, express-validator, jsonwebtoken, bcryptjs, helmet, cors, express-rate-limit |
| Frontend | React 19, React Router 7, Axios, Vite 8, plain CSS (no UI framework) |
| Testing | `node:test` + Supertest + mongodb-memory-server (API), Vitest + React Testing Library (UI), Playwright (end-to-end smoke test) |
| Tooling | oxlint, GitHub Actions CI, Code0 VS Code extension |

---

## Architecture

```mermaid
flowchart LR
  subgraph Client["React (Vite)"]
    P[Pages] --> C[Components]
    C --> API[api/endpoints.js]
    API --> AX[Axios instance<br/>JWT + error interceptors]
    AC[AuthContext] --- AX
  end
  AX -- "/api (JSON)" --> R
  subgraph Server["Express API"]
    R[routes] --> V[validators<br/>express-validator]
    V --> MW[auth middleware<br/>JWT + roles]
    MW --> CT[controllers]
    CT --> S[services<br/>business rules]
    S --> M[Mongoose models]
    EH[central error handler]
  end
  M --> DB[(MongoDB)]
```

The backend is split into **routes → validators → controllers → services → models**:

- **Routes** only wire URLs to middleware and handlers.
- **Validators** reject bad input before any database work.
- **Controllers** translate HTTP into service calls and choose status codes.
- **Services** hold the business rules: token numbering, the queue state machine, department checks.
- **The error handler** maps every error (validation, bad ObjectId, duplicate key, bad JSON, `ApiError`) to one response shape:

```json
{ "success": false, "error": { "message": "Validation failed", "details": [{ "field": "age", "message": "Age must be between 0 and 120" }] } }
```

### Data model

| Collection | Key fields | Notes |
|---|---|---|
| `users` | name, email (unique), passwordHash (`select: false`), role | Hash stripped from JSON output |
| `camps` | name, location, date, departments[], status | Departments must be non-empty and unique (case-insensitive) |
| `patients` | camp, name, age, gender, phone, department, symptoms, tokenNumber, status, calledAt, completedAt | Unique index on `(camp, department, tokenNumber)` |
| `counters` | `_id = "<campId>:<department>"`, seq | Atomic token sequence |

### Design decisions worth calling out

**1. Token numbers come from an atomic counter, not `max(token) + 1`.**
If two volunteers register a patient for the same department at the same moment, a read-then-write approach gives both the same token. `Counter.next()` uses `findOneAndUpdate({ $inc: { seq: 1 } }, { upsert: true })`, which MongoDB executes atomically. The unique compound index acts as a safety net. A test fires 15 registrations in parallel and asserts tokens 1–15 with no duplicates.

**2. "Call next" is a single atomic operation.**
`findOneAndUpdate({ status: 'waiting' }, { status: 'in_consultation' }, { sort: { tokenNumber: 1 } })` both finds the next patient and claims them. Two doctors pressing **Call next** at the same instant get two different patients. This is also covered by a test.

**3. The queue is an explicit state machine.**
`ALLOWED_TRANSITIONS` in `server/src/utils/constants.js` lists the legal moves:

```
waiting ──► in_consultation ──► completed
   │  ▲              │
   ▼  │              ▼
  skipped ◄──────────┘
```

Status updates are conditional on the status that was validated (`{ _id, status: current }`), so a stale screen can't overwrite someone else's change. The client gets a `409`, re-fetches and shows a clear message.

**4. Data integrity rules live on the server.**
The server enforces all of these:
- An admin can't remove a department that already has patients.
- A camp with patients can't be deleted.
- A completed camp rejects new registrations.
- Patients can only be called in an active camp.

---

## Project structure

```
campqueue/
├── server/
│   ├── src/
│   │   ├── app.js              # Express app factory (imported by tests)
│   │   ├── server.js           # DB connect + listen + graceful shutdown
│   │   ├── config/             # env loading, DB connection
│   │   ├── models/             # User, Camp, Patient, Counter
│   │   ├── validators/         # express-validator rule chains
│   │   ├── middleware/         # auth (JWT/roles), validate, errorHandler
│   │   ├── controllers/        # HTTP layer
│   │   ├── services/           # business logic
│   │   ├── routes/             # URL map
│   │   ├── utils/              # ApiError, asyncHandler, constants
│   │   └── scripts/seed.js     # demo data
│   └── tests/                  # API integration tests (in-memory MongoDB)
├── client/
│   └── src/
│       ├── api/                # axios instance, endpoint functions, error helpers
│       ├── context/            # AuthContext (session restore, logout on 401)
│       ├── pages/              # Login, Camps, CampDetail
│       ├── components/         # RegisterPatientForm, QueueBoard, PatientTable, CampStats, …
│       ├── hooks/              # useAsync: shared data fetching (loading, errors, stale responses, refetch)
│       └── utils/              # client-side validation, formatting
├── e2e/smoke_test.py           # Playwright end-to-end run
└── docs/screenshots/
```

---

## Setup and installation

**Prerequisites:** Node.js 20 or newer (22 recommended) and MongoDB 6 or newer, running locally or on MongoDB Atlas.

```bash
git clone https://github.com/Rohith-vijay/campqueue.git
cd campqueue
npm install            # installs the root helper (concurrently)
npm run install:all    # installs server and client dependencies

cp server/.env.example server/.env
# edit server/.env: set MONGO_URI and a long random JWT_SECRET
```

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `5000` | API port |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/campqueue` | Local or Atlas connection string |
| `JWT_SECRET` | *(required in production)* | Signs login tokens |
| `JWT_EXPIRES_IN` | `8h` | One camp day |
| `CLIENT_ORIGIN` | `http://localhost:5173` | CORS allow-list |

## Running the application

```bash
npm run seed   # optional: demo camps, patients and two accounts (wipes CampQueue collections)
npm run dev    # API on :5000 and React on :5173
```

Open **http://localhost:5173**.

| Demo account | Email | Password |
|---|---|---|
| Admin | `admin@campqueue.dev` | `Admin@1234` |
| Volunteer | `volunteer@campqueue.dev` | `Volunteer@1234` |

You can also run the two halves separately with `npm run dev` inside `server/` and inside `client/`.

### API reference

All routes are under `/api`. Every route except `health`, `auth/register` and `auth/login` needs `Authorization: Bearer <token>`.

| Method | Path | Role | Description |
|---|---|---|---|
| GET | `/health` | public | Liveness check |
| POST | `/auth/register` | public | Create account (first user becomes admin) |
| POST | `/auth/login` | public | Get a JWT |
| GET | `/auth/me` | any | Current user |
| GET | `/camps` | any | List camps |
| POST | `/camps` | admin | Create camp |
| GET | `/camps/:id` | any | Camp details |
| PATCH | `/camps/:id` | admin | Update fields or status |
| DELETE | `/camps/:id` | admin | Delete (only if it has no patients) |
| GET | `/camps/:id/stats` | any | Counts by department and status |
| GET | `/camps/:campId/patients` | any | `?q=&status=&department=&page=&limit=` |
| POST | `/camps/:campId/patients` | any | Register a patient and issue a token |
| POST | `/camps/:campId/queue/call-next` | any | `{ department }` claims the next waiting patient |
| PATCH | `/patients/:id/status` | any | `{ status }`, which must be a legal transition |

Status codes: `400` validation or bad id · `401` no or expired token · `403` wrong role · `404` not found or empty queue · `409` business-rule conflict (illegal transition, duplicate, camp closed).

---

## Testing

```bash
npm test                    # both suites
npm test --prefix server    # 31 API integration tests (starts its own in-memory MongoDB)
npm test --prefix client    # 33 unit, hook and component tests
```

**API tests** (`server/tests/`) run against a real `mongod` from mongodb-memory-server, so indexes, aggregations and atomic updates are actually exercised. They cover:

- **Auth:** role bootstrap, the password hash is never returned, validation details, duplicate email, wrong password, missing or garbage token, JSON 404, malformed JSON returning 400.
- **Camps:** CRUD, volunteers blocked with 403, validation, case-insensitive duplicate departments, invalid vs. unknown ids (400 vs. 404), delete and department-removal guards.
- **Patients and queue:** sequential tokens per department, **15 concurrent registrations with no duplicate tokens**, **2 concurrent call-next requests getting different patients**, every legal and illegal transition, completed-camp guard, search, filter (including case-insensitive department matching) and pagination, regex-special search input, aggregation counts, and a direct database read to confirm persistence.

**UI tests** (`client/src/**/*.test.*`) cover:

- **Validation rules.**
- **`RegisterPatientForm`:** blocks an empty submit, sends the right payload, shows the issued token, resets for the next patient, and displays the server's error message.
- **The `useAsync` hook:** loading and error states, ignoring a slow response that arrives after a newer one, refetching, and no updates after unmount.
- **`CampsPage`, `PatientTable` and `QueueBoard`:** the 300 ms search debounce, pagination, resetting to page 1 when a filter changes, the 10-second queue auto-refresh stopping on unmount, and call-next and status actions.

**End-to-end** (`e2e/smoke_test.py`, Playwright) logs in with a wrong and then a correct password, checks form validation, registers a patient, calls the next patient in two departments, marks one done, searches by phone, checks the dashboard numbers, reloads to confirm the session persists, hits the 404 page and renders the mobile layout. The screenshots below come from this run.

### Bugs found and fixed during testing
1. **Unknown `/api/*` routes returned 401 instead of 404.** `router.use(requireAuth)` ran before the 404 handler. Fixed by scoping auth to `/camps` and `/patients`, which a test now covers.
2. **Pagination values arrived as strings under Express 5.** `req.query` is re-parsed on every access in Express 5, so express-validator's `.toInt()` sanitising was lost. Fixed by reading filters with `matchedData()`.
3. **Jest could not handshake with the MongoDB 7 driver** ("Missing required sub-document 'driver'") because of Jest's VM sandbox. A plain Node connection worked, so the API tests moved to Node's built-in `node:test` runner with the `expect` library.
4. **Mongoose 9 deprecation:** replaced `{ new: true }` with `{ returnDocument: 'after' }`.
5. **Cramped mobile header:** the user's name is hidden below 760px.
6. **The department filter was case-sensitive.** Registration matched departments case-insensitively, but listing used an exact match, so `?department=eye` missed patients stored under `Eye`. Found with Code0 and fixed with an escaped, anchored, case-insensitive match plus a regression test (see the Code0 section).
7. **Failed reloads became unhandled promise rejections** after queue actions and camp creation (introduced during the `useAsync` refactor and caught in review).

---

## Screenshots

| Login with error handling | Camps |
|---|---|
| ![](docs/screenshots/01-login.png) | ![](docs/screenshots/02-camps.png) |
| **Registration and token** | **Queue board** |
| ![](docs/screenshots/03-register.png) | ![](docs/screenshots/04-queue.png) |
| **Patients (search, filter, pagination)** | **Dashboard** |
| ![](docs/screenshots/05-patients.png) | ![](docs/screenshots/06-dashboard.png) |

<p align="center"><img src="docs/screenshots/07-mobile.png" width="300" alt="Mobile queue board"/></p>

<!-- Optional: add a 1–2 minute demo video link (Loom or YouTube) here -->

---

## AI development experience: Code0

I used the **Code0 (CodeZero) VS Code extension** by Frigga Labs, running in agent mode on a free OpenRouter model, for three tasks: **understanding** the codebase, a **refactor with tests**, and **finding and fixing a bug**.

My rule for every task: nothing Code0 produced went in until it had been read against the actual code and checked with the test suite and the linter. Each task below lists what that review turned up, including where Code0 was wrong.

### Tasks where I used Code0

#### 1. Understanding how token numbers are issued
- **What I asked Code0:** *"Explain how a patient gets a token number in this project, from the React form to MongoDB. Why is there a separate Counter collection instead of using max(tokenNumber) + 1?"*
- **How it helped:** In about a minute (13 tool calls) it read six files, from `RegisterPatientForm.jsx` and `endpoints.js` through `patientService.js`, `Counter.js` and `Patient.js` to `patients.test.js`. It traced the request end to end. It explained the read-then-write race with a side-by-side example of two volunteers registering at once, and pointed to the atomic `$inc` and the unique compound index as the two layers of protection.
- **What I verified:**
  - Every file and line number it cited was correct.
  - I ran the concurrency test (`node --test --test-name-pattern="concurrent" tests/patients.test.js`), which passes.
  - Reading its answer against the code showed four problems:
    1. It said the UI shows "Eye-7"; `tokenLabel()` actually produces **E-7**.
    2. It skipped the validator, `requireAuth` and controller layers between the route and the service.
    3. Its argument that max+1 "wouldn't work anyway" across departments is weak: a max+1 query can be filtered by camp and department. The real reason is the race.
    4. It missed a trade-off. `Counter.next()` runs before `Patient.create()`, so if the create fails, that token number is used up and **left as a gap**. That's acceptable for a queue, and strict numbering would need a transaction.
- **Outcome:** No code change, but a clear, checked understanding of why both the counter and the unique index exist.

#### 2. Refactoring data fetching into a reusable, tested hook
- **What I asked Code0:** *"CampsPage, QueueBoard and PatientTable fetch data in useEffect and call setState synchronously, which triggers the oxlint react(set-state-in-effect) warning. Create a reusable useAsync hook … that handles loading, error, data, ignoring stale responses, and a refetch function. Then refactor these three components to use it. Keep the existing behaviour: PatientTable's search debounce and pagination, and QueueBoard's 10-second auto-refresh."*
- **How it helped:** It produced `client/src/hooks/useAsync.js`, moved all three components onto it, and wrote **22 new tests**: 6 for the hook, 3 for `CampsPage`, 6 for `PatientTable` and 7 for `QueueBoard`. The hook ignores responses that arrive after a newer request, doesn't update after unmount, and avoids the lint rule by updating its loading state during render when its inputs change.
- **What I verified:**
  - **The process was slow and messy:** 38 minutes, about 800k tokens and 87 tool calls. Several intermediate versions were broken (missing imports, a default/named import mismatch, `QueueBoard` holding list state that never updated). Its delete commands also failed on Windows. It noticed and fixed all of these itself.
  - **Reviewing the final code found a bug it had introduced:** after a queue action, `QueueBoard` now called `await refetch()` inside a `catch`, so a failed reload became an **unhandled promise rejection**. `CampsPage.createCamp` had the same pattern, and would show an error even though the camp had been saved. Both were fixed by catching the failed reload, which the hook already records in its error state.
  - **Its summary contained a false claim:** that `CampStats` had "remaining warnings". The original lint run flagged only the three files above.
  - I ran `npm run lint` (0 warnings) and `npm test` myself; CI also passed on GitHub.
- **Outcome:** Lint warnings went from **3 to 0** and client tests from **11 to 33**, with the data-fetching logic in one tested place instead of three copies. The trade-off is a roughly 100-line hook in place of three short effects.

#### 3. Finding and fixing the department-filter bug
- **What I asked Code0:** *"Review server/src/services/patientService.js for edge cases. Is the department filter in listPatients consistent with how registerPatient matches departments?"*
- **How it helped:** It found the inconsistency. Registration matches departments case-insensitively and stores the camp's spelling, but the list filter used an exact match, so `?department=eye` returned nothing for patients stored under `Eye`. It fixed this with a case-insensitive filter that escapes the input before building the regex and anchors it to the whole value, and added a regression test.
- **What I verified:**
  - **The fix is injection-safe:** the input is escaped and the pattern anchored with `^…$`.
  - **The test really catches the bug.** Code0 wrote the test together with the fix, so nothing showed it failing first. I temporarily removed the fix and confirmed the new test **fails**, then restored it and confirmed it **passes**.
  - **Its justification had two weak points.** It said the unique index on `(camp, department, tokenNumber)` "still bounds results", but that index prevents duplicate tokens and is irrelevant to this query. It also argued the only alternative was rejecting unknown departments with a 400. A better alternative exists: `listPatients` already loads the camp, so it could map `eye` to the canonical `Eye` and use an exact match, which can use the index. At camp scale the difference doesn't matter, so the regex fix stays.
- **Outcome:** The department filter now behaves the same way as registration, and server tests went from **30 to 31**.

### Reflections
Code0 was best at **navigating and explaining** the codebase: Task 1 took about a minute and its file and line references were accurate. On the larger refactor it got to a good result, but only after a long, error-prone process, and its final summary still contained a bug and a false claim. That makes reviewing its output a required step, not an optional one.

I'll be transparent about the tooling. The initial project was built with AI assistance (Claude), and I also used Claude as a second reviewer of Code0's output in Tasks 2 and 3, which is how the unhandled rejection was caught and fixed. Next time I'd give Code0 smaller, single-component prompts, because the free model hit its daily request limit during Task 2, and I'd ask it for a failing test *before* any fix.

---

## Known limitations

- **No real-time push.** Queue screens poll every 10 seconds. Socket.IO or server-sent events would make "Call next" appear instantly on every screen.
- **Open registration and the first-user-is-admin rule** are fine for a demo. A real deployment needs invite-only accounts and an admin screen to manage roles; there's no role-change endpoint yet.
- **The JWT is kept in `localStorage`.** That's simple, but an XSS bug could read it. An httpOnly cookie with CSRF protection is safer.
- **The queue board loads up to 100 patients per status.** Very large camps would need per-department pagination.
- **No offline mode.** Camps in rural areas often have patchy internet. A PWA with an IndexedDB queue that syncs later would help.
- **Mobile numbers are validated for India only** (10 digits starting with 6–9).
- **No audit trail** of which volunteer changed which status (`registeredBy` is stored, status changes aren't).

## License

MIT
