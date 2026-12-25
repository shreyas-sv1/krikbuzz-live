# 🏏 Krikbuzz Live

An AI-powered, real-time cricket match centre featuring live scores, ball-by-ball commentary, over predictions, leaderboards, fan chat, voice questions, offline scorecards and cricket milestone notifications.

## 🚀 Live Demo

- **Frontend:** https://krikbuzz-live-pink.vercel.app
- **Backend:** https://krikbuzz-live-backend-uhbu.onrender.com
- **Health API:** https://krikbuzz-live-backend-uhbu.onrender.com/api/health
- **GitHub:** https://github.com/shreyas-sv1/krikbuzz-live

Demo match ID: `demo`

Bengaluru Strikers and Mumbai Thunder play continuously repeating simulated T20 matches while the backend is running.

---

## ✨ Features

### Live Match Centre

- Real-time cricket scoreboard.
- Ball-by-ball delivery updates.
- Accurate runs, wickets, overs and run rate.
- Legal and illegal delivery handling.
- Automatic innings transitions and match cycles.
- Persistent delivery history.
- Target delivery interval of 2.5 seconds.

### WebSocket Communication

- Real-time, match-specific delivery broadcasting.
- Increasing delivery sequence numbers.
- Automatic reconnection.
- Ordered historical replay in batches of 200.
- Duplicate delivery prevention.
- Sequence-gap detection.
- Backpressure management.

### Authentication and Authorization

- User signup and login.
- JWT-based authentication.
- bcrypt password hashing.
- Server-enforced fan and admin roles.
- Protected API endpoints.
- Admin-only manual simulation.
- Authentication rate limiting.

### Predictions and Leaderboard

- Predict runs scored in an upcoming over.
- Prediction buckets: 0–5, 6–10 and 11+.
- Automatic prediction locking when an over starts.
- Duplicate prediction prevention.
- Transactional points calculation.
- Real-time leaderboard updates.

### Fan Chat

- Real-time match-specific chat.
- Persistent message history.
- Five message attempts per ten seconds.
- AI-powered content moderation.
- Local abusive-language detection.
- Moderation decision caching and request deduplication.
- HTTP 422 for blocked abusive content.
- HTTP 429 for rate-limit violations.

### AI-Powered Features

- Fresh AI-generated ball commentary.
- Immediate data-grounded commentary fallback.
- Database-grounded Ask the Match.
- Player-specific and team-specific statistical questions.
- Refusal of unsupported questions.
- AI-assisted chat moderation.
- Innings summaries with three highlights.
- Persistent AI request budgeting.

### Progressive Web App

- Installable web application.
- Versioned service worker.
- Offline scorecard viewing.
- Cached recent ball history.
- Offline indicator and last-updated timestamp.
- Automatic connection recovery.

### Voice Ask the Match

- Browser speech recognition.
- Microphone permission handling.
- Voice-to-text cricket questions.
- Typed input available as a fallback.

### Cricket Milestone Notifications

- Browser push notifications using Web Push and VAPID.
- Wicket alerts.
- Half-century alerts.
- Century alerts.
- Five-wicket haul alerts.
- Persistent device subscriptions.
- Duplicate event protection.
- Expired subscription cleanup.
- Background notification delivery.

---

## 🛠️ Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript, Vite |
| Backend | Node.js, Express, TypeScript |
| Database | PostgreSQL, Neon |
| Real-time | Native WebSockets using ws |
| AI Provider | Groq |
| AI Model | GPT-OSS 20B |
| Authentication | JWT |
| Password Security | bcryptjs |
| Validation | Zod |
| HTTP Security | Helmet, CORS, express-rate-limit |
| Progressive Web App | Service Worker, Web App Manifest |
| Push Notifications | Web Push, VAPID |
| Testing | Node.js Test Runner, tsx, ESLint |
| Frontend Deployment | Vercel |
| Backend Deployment | Render |
| Version Control | Git and GitHub |

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    A[React Frontend / PWA]
    B[Express REST API]
    C[WebSocket Hub]
    D[Ball Simulator]
    E[Cricket Engine]
    F[Match Service]
    G[(PostgreSQL)]
    H[Authentication Service]
    I[Prediction Service]
    J[Chat Service]
    K[Ask the Match]
    L[AI Commentary Worker]
    M[Groq LLM]
    N[Innings Summary Service]
    O[Notification Service]
    P[Browser Service Worker]

    A <-->|REST API| B
    A <-->|WebSocket| C

    D --> E
    E --> F
    F --> G
    F --> C

    B --> H
    B --> I
    B --> J
    B --> K

    H --> G
    I --> G
    J --> G
    K --> G

    L --> G
    L --> M
    L --> C

    K --> M
    J --> M

    F --> N
    N --> M
    N --> G
    N --> C

    F --> O
    O --> G
    O --> P
```

### Delivery Lifecycle

1. The simulator generates a cricket delivery.
2. The match row is locked using a PostgreSQL transaction.
3. The delivery receives its next sequence number.
4. The ball and updated scoreboard are persisted atomically.
5. Completed-over predictions are settled.
6. The committed delivery is broadcast to connected fans.
7. Background services generate AI commentary, innings summaries and milestone notifications.

External AI requests and push notification delivery are not awaited on the critical ball broadcast path.

---

## 📂 Project Structure

```text
krikbuzz-live/
│
├── backend/
│   ├── database/
│   │   └── schema.sql
│   │
│   ├── src/
│   │   ├── config/
│   │   ├── engine/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   │   ├── aiBudget.ts
│   │   │   ├── aiService.ts
│   │   │   ├── askService.ts
│   │   │   ├── chatService.ts
│   │   │   ├── commentaryService.ts
│   │   │   ├── commentaryTemplates.ts
│   │   │   ├── commentaryWorker.ts
│   │   │   ├── matchService.ts
│   │   │   ├── moderationService.ts
│   │   │   ├── notificationService.ts
│   │   │   ├── predictionService.ts
│   │   │   ├── pushService.ts
│   │   │   └── summaryService.ts
│   │   ├── simulator/
│   │   ├── websocket/
│   │   └── server.ts
│   │
│   ├── .env.example
│   └── package.json
│
├── frontend/
│   ├── public/
│   ├── scripts/
│   │   └── generate-sw.mjs
│   ├── src/
│   │   ├── components/
│   │   ├── hooks/
│   │   │   └── useLiveMatch.ts
│   │   ├── services/
│   │   │   ├── api.ts
│   │   │   └── scoreCache.ts
│   │   ├── App.tsx
│   │   └── App.css
│   └── package.json
│
├── .gitignore
└── README.md
```

---

## ⚙️ Installation and Setup

### Prerequisites

- Node.js 22
- npm
- Git
- PostgreSQL database
- Groq API key for AI-powered features

### 1. Clone the Repository

```bash
git clone https://github.com/shreyas-sv1/krikbuzz-live.git
cd krikbuzz-live
```

### 2. Install Backend Dependencies

```bash
cd backend
npm ci --include=dev
```

### 3. Configure Environment Variables

Create `backend/.env` using `.env.example` as a reference.

```env
PORT=8080

DATABASE_URL="your_postgresql_connection_string"

JWT_SECRET="your_secure_jwt_secret"

ADMIN_EMAIL="your_admin_email"
ADMIN_PASSWORD="your_secure_admin_password"

AI_API_KEY="your_groq_api_key"
AI_BASE_URL="https://api.groq.com/openai/v1"
AI_MODEL="openai/gpt-oss-20b"

FRONTEND_ORIGINS="http://localhost:5173"
TRUST_PROXY_HOPS=0

VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_SUBJECT="mailto:your-email@example.com"
```

Generate a secure JWT secret:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Generate VAPID keys for push notifications:

```bash
npx web-push generate-vapid-keys --json
```

Never commit actual environment files, API keys, JWT secrets, database credentials or private VAPID keys.

### 4. Initialize the Database

```bash
npm run db:check
npm run db:migrate
npx tsx src/seed.ts
npx tsx src/seed-admin.ts
```

Use a separate development database when running the simulator locally.

### 5. Start the Backend

```bash
npm run dev
```

Backend URL:

```text
http://localhost:8080
```

Health check:

```text
http://localhost:8080/api/health
```

Expected response:

```json
{
  "status": "ok"
}
```

### 6. Start the Frontend

Open a separate terminal.

```bash
cd frontend
npm ci
```

Create `frontend/.env`:

```env
VITE_API_URL=http://localhost:8080
VITE_WS_URL=ws://localhost:8080/ws
```

Start the application:

```bash
npm run dev
```

Frontend URL:

```text
http://localhost:5173
```

### Production Build and PWA Testing

```bash
npm run lint
npm run build
npm run preview -- --port 5173
```

The PWA service worker is registered only in production builds.

---

## 📡 API Documentation

### Authentication APIs

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/signup` | Register a fan |
| POST | `/api/auth/login` | Authenticate a user |
| GET | `/api/auth/me` | Retrieve authenticated user |

### Match APIs

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Health check |
| GET | `/api/matches` | Available matches |
| GET | `/api/matches/:id/balls?since=0` | Ordered ball history |
| POST | `/api/matches/:id/simulate` | Admin-only simulation |

### Prediction APIs

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/matches/:id/prediction-window` | Available prediction window |
| POST | `/api/matches/:id/predictions` | Submit prediction |
| GET | `/api/matches/:id/leaderboard` | Retrieve leaderboard |

### Chat and AI APIs

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/matches/:id/chat` | Chat history |
| POST | `/api/matches/:id/chat` | Send moderated chat |
| POST | `/api/matches/:id/ask` | Ask a match question |
| GET | `/api/matches/:id/summaries` | Innings summaries |

### Push Notification APIs

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/matches/:id/push/public-key` | Retrieve public VAPID key |
| POST | `/api/matches/:id/push/subscribe` | Subscribe to alerts |
| POST | `/api/matches/:id/push/unsubscribe` | Disable subscription |

### Authentication Header

Protected endpoints require:

```http
Authorization: Bearer <JWT_TOKEN>
```

### Signup Request

```json
{
  "email": "fan@example.com",
  "password": "ExamplePassword123",
  "name": "Cricket Fan"
}
```

### Prediction Request

```json
{
  "innings": 1,
  "over": 5,
  "bucket": "6-10"
}
```

### Chat Request

```json
{
  "text": "What an amazing cricket match!"
}
```

### Ask the Match Request

```json
{
  "question": "How many runs has Mumbai Thunder scored?"
}
```

The API returns:

```json
{
  "answer": "..."
}
```

The actual answer depends on stored match statistics.

### HTTP Error Codes

| Status | Meaning |
|---|---|
| 400 | Invalid request |
| 401 | Authentication required or invalid credentials |
| 403 | Insufficient permissions |
| 409 | Conflict or closed prediction window |
| 422 | Message blocked by moderation |
| 429 | Rate limit exceeded |
| 503 | AI service temporarily unavailable |

---

## 🔌 WebSocket Communication

Local WebSocket endpoint:

```text
ws://localhost:8080/ws?matchId=demo&since=0
```

Production WebSocket endpoint:

```text
wss://krikbuzz-live-backend-uhbu.onrender.com/ws?matchId=demo&since=0
```

### Supported Events

| Event | Description |
|---|---|
| `ball` | Live or replayed delivery |
| `commentary` | Fresh AI commentary update |
| `chat` | New fan chat message |
| `leaderboard` | Updated leaderboard |
| `innings_summary` | AI-generated innings highlights |

### Reconnection and Replay

Every delivery has a unique, increasing sequence number.

When a client disconnects, it retains its last successfully processed sequence.

For example, if a fan disconnects after ball 150 and reconnects after ball 158:

1. The client reconnects with `since=150`.
2. The server registers the client in replay mode.
3. PostgreSQL supplies missing deliveries in ascending order, in batches of up to 200.
4. New deliveries generated during replay advance a sequence watermark called `pendingSeq`.
5. The server fetches additional batches until the client catches up.
6. Normal live broadcasting resumes.

```mermaid
sequenceDiagram
    participant Fan
    participant Hub
    participant PostgreSQL

    Fan->>Hub: Connect with since=150
    Hub->>PostgreSQL: Read latest sequence
    PostgreSQL-->>Hub: Sequence 158

    Hub->>PostgreSQL: Retrieve missed deliveries
    PostgreSQL-->>Hub: Balls 151 to 158
    Hub-->>Fan: Ordered replay

    Note over Hub: New deliveries advance pendingSeq

    Hub->>PostgreSQL: Retrieve additional deliveries
    PostgreSQL-->>Hub: Remaining balls
    Hub-->>Fan: Replay remaining balls

    Note over Hub,Fan: Replay completed

    Hub-->>Fan: Continue live deliveries
```

The hub does not maintain an unlimited in-memory array of live deliveries during replay. PostgreSQL provides durable delivery history.

Historical replay pauses when the client's outgoing buffer exceeds 256 KiB. A client that remains too slow for 30 seconds can be disconnected and allowed to reconnect.

The hub also enforces a 1 MiB outgoing-buffer threshold.

The frontend ignores duplicates and reconnects when it detects a sequence gap.

### Returning-User Recovery

Returning fans always resume from their last successfully processed cached sequence, regardless of the number of missed deliveries.

The backend replays missed balls in ordered database batches before switching to live delivery.

The frontend processes every replayed ball while retaining only the latest 60 deliveries for display. During historical replay, UI rendering is throttled to reduce unnecessary React rendering.

First-time visitors load the latest scorecard and recent delivery history.

A frontend integration test successfully recovered 400 missed deliveries from a genuine historical scorecard through the deployed backend using a local frontend.

---

## 🏏 Cricket Simulation Engine

The simulator targets one delivery every 2.5 seconds under normal operating conditions.

The engine supports:

- Dot balls.
- Singles, doubles and triples.
- Fours and sixes.
- Wickets.
- Wides and no-balls.
- Strike rotation.
- Bowling rotation.
- Innings transitions.
- Chase targets.
- Repeating match cycles.

Only legal deliveries contribute to the over count.

```text
7.4 overs = 7 completed overs + 4 legal deliveries
```

Run-rate calculation:

```text
Run Rate = (Total Runs × 6) / Legal Balls
```

Match updates and delivery persistence are handled transactionally.

---

## 🎯 Prediction System

### Prediction Buckets

| Bucket | Runs |
|---|---|
| 0–5 | 0 to 5 runs |
| 6–10 | 6 to 10 runs |
| 11+ | 11 or more runs |

### Scoring Rules

| Prediction Result | Points |
|---|---|
| Correct bucket | 10 |
| Adjacent bucket | 3 |
| Incorrect distant bucket | 0 |

### Prediction Workflow

```mermaid
flowchart TD
    A[Fan submits prediction] --> B[Validate prediction window]
    B --> C{Window open?}
    C -->|No| D[Reject request]
    C -->|Yes| E[Check duplicate prediction]
    E --> F[Save prediction]
    F --> G[Over ends]
    G --> H[Calculate actual runs]
    H --> I[Award points]
    I --> J[Update leaderboard]
```

Database uniqueness constraints and transaction-based locking prevent duplicate predictions and race conditions.

Predictions are locked when an over's first delivery occurs, including illegal deliveries.

---

## 🤖 AI Integration

Krikbuzz Live uses Groq to provide intelligent cricket features.

### 1. Ball-by-Ball Commentary

Every delivery receives immediate commentary using an AI-authored template bank.

Templates rely on actual delivery information, including:

- Batter.
- Bowler.
- Runs.
- Extras.
- Wickets.
- Delivery sequence.

Fresh AI commentary is generated asynchronously when provider quota is available.

```mermaid
flowchart TD
    A[Generate delivery] --> B[Create instant commentary]
    B --> C[Store delivery]
    C --> D[Broadcast immediately]
    C --> E[Background AI worker]
    E --> F{AI available?}
    F -->|Yes| G[Generate fresh AI commentary]
    G --> H[Validate and store]
    H --> I[Broadcast commentary update]
    F -->|No| J[Keep instant commentary]
```

The database commentary field remains pending until a fresh AI response is stored.

The frontend distinguishes:

- **Instant commentary:** deterministic, data-grounded template.
- **AI commentary:** fresh commentary generated by the AI provider.

The background AI worker processes batches of up to 20 deliveries using compact JSON inputs and responses. Valid commentary is persisted in a single database update before commentary events are broadcast.

Response validation checks sequence numbers, duplicates, length and supported factual sentence forms. Generated wording that introduces unsupported players, runs, shot types, dismissal methods or milestones is rejected.

Valid lines from partial AI responses are retained. Missing or rejected lines continue to use instant commentary.

A real Groq integration test accepted 20 of 20 commentary lines in 2,294 ms. Production acceptance rates can vary, and the validator deliberately restricts creative wording.

The worker prioritizes recent deliveries while fans are watching. The configured allowance of 50 commentary requests per rolling 24 hours permits at most 1,000 fresh lines with complete 20-ball batches, before considering token limits or rejected responses.

Fresh AI commentary for every ball around the clock is not guaranteed because of provider quotas.

### 2. Ask the Match

Supported questions include:

- Who is the top scorer?
- What is the current score?
- What is the run rate?
- How many wickets have fallen?
- What is the target?
- How many boundaries have been scored?
- How many runs has Mumbai Thunder scored?
- What is Bengaluru Strikers' score?
- How many runs has a specific batter scored?

Common questions are routed deterministically without consuming AI quota.

Team names are recognized before player names.

```mermaid
flowchart TD
    A[Fan asks question] --> B[Deterministic intent routing]
    B --> C{Recognized question?}
    C -->|Yes| D[Query PostgreSQL]
    C -->|No| E[AI intent classification]
    E --> F{Supported intent?}
    F -->|Yes| D
    F -->|No| G[Refuse unsupported question]
    D --> H[Calculate actual statistics]
    H --> I[Return grounded answer]
```

### How Numerical Hallucinations Are Prevented

- SQL retrieves actual statistics.
- Queries are parameterized.
- Numerical answers use deterministic formatting.
- The LLM classifies unfamiliar supported questions.
- The model cannot execute arbitrary SQL.
- Unsupported information is refused.
- Team and player statistics are calculated from stored deliveries.

AI commentary is constrained to validated factual wording. Unsupported generated lines are rejected, and the immediate template fallback remains available.

### 3. AI Chat Moderation

The moderation service classifies new messages as:

- `ALLOW`
- `BLOCK`

Obvious abusive language is blocked without an AI request.

Successful moderation decisions are cached for six hours, with a maximum of 1,000 entries.

Identical simultaneous messages share one in-flight AI request.

Blocked messages return HTTP 422 and are not stored or broadcast.

If the provider is unavailable, previously moderated messages may reuse their cached decisions. New messages requiring moderation are rejected temporarily rather than published without checks.

### 4. Innings Summary

When an innings ends:

1. Retrieve the stored match statistics.
2. Calculate actual innings figures.
3. Generate three highlights using AI.
4. Store the generated summary.
5. Broadcast the summary to connected fans.

Summary generation depends on AI availability and quota.

### 5. AI Request Budget

| Purpose | Configured Limit |
|---|---|
| Commentary | 50 requests per rolling 24 hours |
| Summary | 10 requests per rolling 24 hours |
| Interactive | Uses available capacity up to total limit |
| Total | 95 requests per rolling 24 hours |
| Total minute limit | 9 requests |
| Background minute limit | 5 requests |

PostgreSQL advisory locking prevents concurrent requests from exceeding the configured budget.

Provider HTTP 429 responses trigger a cooldown.

The limits were chosen based on the observed Groq account quota. Actual provider request and token limits must be checked before increasing them.

---

## 📱 Progressive Web App

The production build automatically generates a versioned service worker.

The service worker precaches public application assets:

- HTML.
- CSS.
- JavaScript.
- Manifest.
- Application icons.

The browser stores the latest public match snapshot and recent deliveries using localStorage.

When the internet connection is lost:

- The application can still open.
- The last saved scorecard is displayed.
- The last updated timestamp is shown.
- Live features reconnect when connectivity returns.

Authentication tokens, private API responses and chat messages are not cached by the service worker.

Real-time chat, predictions and AI interactions require network access.

---

## 🎙️ Voice Ask the Match

Browser speech recognition converts spoken cricket questions into text.

The user can review the recognized question before submitting it.

Microphone permissions and supported browser speech services are required.

Typed questions remain available when voice recognition is unavailable.

---

## 🔔 Cricket Milestone Notifications

Krikbuzz Live uses Web Push notifications with VAPID authentication.

Supported alerts:

| Event | Example |
|---|---|
| Wicket | Rohan Sharma is out |
| Half-century | Dev Shah reaches 52 runs |
| Century | Vikram Singh reaches 103 runs |
| Five-wicket haul | Harish Yadav takes his fifth wicket |

Milestones are calculated from committed delivery data.

For example, when a player progresses from 48 to 54 runs, the system correctly detects that the 50-run threshold has been crossed.

Database event keys prevent duplicate dispatch.

Notification processing happens asynchronously and does not directly block live broadcasting.

Expired browser subscriptions are removed automatically.

Notifications require browser permission, a supported push provider, backend availability and internet connectivity.

Push delivery is best-effort and does not currently include a durable retry queue.

---

## 🗄️ Database Design

| Table | Purpose |
|---|---|
| `users` | Accounts and roles |
| `matches` | Current match state |
| `balls` | Sequenced delivery history |
| `predictions` | Predictions and points |
| `chat_messages` | Moderated chat |
| `innings_summaries` | Innings highlights |
| `ai_requests` | Persistent AI request budget |
| `push_subscriptions` | Browser notification subscriptions |
| `push_notification_events` | Duplicate notification prevention |

```mermaid
erDiagram
    USERS ||--o{ PREDICTIONS : submits
    USERS ||--o{ CHAT_MESSAGES : sends
    USERS ||--o{ PUSH_SUBSCRIPTIONS : subscribes

    MATCHES ||--o{ BALLS : contains
    MATCHES ||--o{ PREDICTIONS : receives
    MATCHES ||--o{ CHAT_MESSAGES : hosts
    MATCHES ||--o{ INNINGS_SUMMARIES : generates
    MATCHES ||--o{ PUSH_SUBSCRIPTIONS : supports
    MATCHES ||--o{ PUSH_NOTIFICATION_EVENTS : produces
```

---

## 🧪 Testing

### Backend Unit Tests

```bash
cd backend
npm run build
npm test
```

Latest results:

| Category | Passed |
|---|---|
| Cricket Engine | 8/8 |
| Prediction Scoring | 4/4 |
| Milestone Detection | 9/9 |
| AI Commentary Validation | 13/13 |
| Total | 34/34 |

### Frontend Verification

```bash
cd frontend
npm run lint
npm run build
```

- ESLint: zero errors.
- TypeScript build: passed.
- Vite production build: passed.
- Service worker generation: passed.

### Production Contract Tests

```powershell
$env:TEST_API_URL="https://krikbuzz-live-backend-uhbu.onrender.com"

npm run test:contract
```

Enable write tests:

```powershell
$env:TEST_WRITE="1"

npm run test:contract

Remove-Item Env:TEST_WRITE
```

Write tests create test records and should be enabled deliberately.

To include normal AI-moderated chat, enable both write tests and the AI chat test:

```powershell
$env:TEST_WRITE="1"
$env:TEST_AI_CHAT="1"
npm run test:contract
Remove-Item Env:TEST_WRITE
Remove-Item Env:TEST_AI_CHAT
```

The AI-dependent test requires available provider quota.

Latest recorded production full regression:

- 17 tests passed.
- 0 failed.
- 1 skipped.

The skipped test was normal AI-moderated chat.

An earlier production run passed all 18 contract tests.

### WebSocket Fan-Out Test

```powershell
$env:TEST_API_URL="https://krikbuzz-live-backend-uhbu.onrender.com"

npm run test:fanout
```

Latest recorded production benchmark:

| Metric | Result |
|---|---|
| Concurrent clients | 50 |
| Balls tested | 10 |
| Total deliveries | 500/500 |
| Sequence gaps | 0 |
| Maximum latency upper bound | 259.7 ms |
| Balls satisfying one-second target | 10/10 |

Previous calibrated production runs also passed with maximum latency upper bounds of 282.6 ms, 365.4 ms and 908.7 ms.

One earlier run experienced latency spikes and passed 8 out of 10 balls.

The load tests account for server/client clock differences and timing uncertainty.

These measurements are test results, not a guaranteed production SLA.

### WebSocket Long-History Replay Test

```powershell
npm run test:ws -- 0 --verify
```

Recorded production results:

- 11,065 historical deliveries verified.
- Approximately 4.09 seconds for historical replay.
- 8 missed deliveries recovered after a 15-second disconnect.
- Zero sequence gaps.
- Live delivery resumed successfully.

### Production Concurrency Tests

```powershell
$env:TEST_API_URL="https://krikbuzz-live-backend-uhbu.onrender.com"
$env:TEST_WRITE="1"
npm run test:concurrency
Remove-Item Env:TEST_WRITE
```

Recorded production results:

| Scenario | Result |
|---|---|
| Five simultaneous prediction submissions | One accepted, four HTTP 409 responses |
| Submission after prediction window closed | HTTP 409 |
| Five concurrent abusive chat attempts | Five HTTP 422 responses |
| Sixth concurrent chat attempt | HTTP 429 |
| Overall concurrency test suite | 4/4 passed |

The recorded prediction test crossed an over boundary and demonstrated safe rejection of raced requests. Database uniqueness constraints and the separate contract tests provide duplicate-prediction protection.

The chat concurrency test verifies the attempt-rate limiter using rejected messages without consuming AI moderation quota.

### Bonus Feature Testing

- Real browser push delivery verified.
- Offline PWA reload verified.
- Automatic offline recovery verified.
- Voice question input implemented.
- Milestone threshold and duplicate rules covered by unit tests.

The recorded benchmarks reflect testing after the deployed replay and commentary improvements on December 25, 2026. The latest recorded source revision at the time of this testing was b17b242.

These are measured test results, not an unlimited-load certification or guaranteed latency SLA.

---

## 🔐 Security Features

- bcrypt password hashing.
- JWT authentication.
- Server-side role-based authorization.
- Parameterized SQL queries.
- Input validation using Zod.
- HTTP security headers using Helmet.
- Restricted CORS configuration.
- HTTPS and secure WebSockets.
- Database SSL verification.
- Authentication and chat rate limiting.
- Persistent AI request budgeting.
- Database transaction locking.
- Unique database constraints.
- Notification endpoint allowlisting.
- Notification subscription ownership.
- Environment-based secret management.

Render's public proxy path was tested with:

```env
TRUST_PROXY_HOPS=3
```

Local development uses zero trusted proxy hops.

Production proxy configuration must match the actual deployment network path.

---

## 📈 Scalability

The current application uses a single backend instance.

At approximately 100,000 concurrent fans, potential bottlenecks include:

- WebSocket connection memory.
- Outgoing network bandwidth.
- JSON serialization and CPU usage.
- Simultaneous reconnect traffic.
- PostgreSQL query load.
- AI provider quotas.
- Notification throughput.

Future production-scale improvements include:

1. Multiple WebSocket gateway instances.
2. Redis Pub/Sub or durable event streaming.
3. Load balancing.
4. A single coordinated match simulator.
5. Distributed rate limiting.
6. Cached scoreboard snapshots.
7. Dedicated AI and notification workers.
8. Durable retry queues.
9. Monitoring and observability.

The application has been tested with 50 concurrent clients, not 100,000.

---

## ✅ Requirements Checklist

| Requirement | Status |
|---|---|
| M1 - Authentication and roles | Implemented and tested |
| M2 - Live feed and persistent deliveries | Implemented and tested |
| M3 - WebSocket fan-out and replay | Production fan-out and long-history tests passed; 400-ball frontend recovery verified |
| M4 - Predictions and leaderboard | Implemented and tested |
| M5 - Fan chat and AI moderation | Implemented; provider-dependent |
| M6 - AI commentary and grounded Q&A | Grounded Q&A implemented; fresh commentary quota-limited; instant commentary available for each delivery |
| M7 - Responsive UI and accessibility basics | Implemented |
| G1 - Redis multi-instance scaling | Future improvement |
| G2 - AI innings summary | Implemented |
| Bonus - PWA offline scorecard | Implemented and tested |
| Bonus - Voice Ask the Match | Implemented |
| Bonus - Push notifications | Implemented and live delivery tested |

---

## ⚠️ Known Limitations

- Render's free hosting plan may suspend the backend during inactivity. UptimeRobot monitors the public health endpoint every five minutes. Continuous 24-hour availability is not guaranteed.
- Groq request and token quotas limit fresh AI commentary, summaries and moderation.
- Instant commentary templates maintain coverage but are not freshly generated by an LLM for every individual delivery.
- New chat messages requiring AI moderation may be temporarily rejected when AI is unavailable.
- AI commentary uses constrained factual validation. Valid wording may be rejected, and fresh AI generation for every ball is not guaranteed under free-provider quotas.
- The current backend uses a single WebSocket instance.
- Redis-based multi-instance scaling is not implemented.
- Push notifications are best-effort without durable retry processing.
- Chrome and Firefox push providers are supported; Edge and Safari are not fully supported.
- The simulation credits every generated wicket to the bowler and does not model separate dismissal types.
- Voice recognition depends on browser support.
- The 100,000-fan architecture is a proposed scaling design, not a tested deployment.

---

## 👨‍💻 Development Roadmap

| Day | Milestone |
|---|---|
| Day 1 | Project setup, authentication, PostgreSQL, cricket engine and WebSockets |
| Day 2 | Predictions, leaderboard and fan chat |
| Day 3 | AI integration, grounded answers, moderation, summaries and frontend |
| Day 4 | Deployment, performance testing, PWA, voice, push notifications and engineering improvements |

---

## 🔗 Repository

[GitHub — Krikbuzz Live](https://github.com/shreyas-sv1/krikbuzz-live)

[Live Application](https://krikbuzz-live-pink.vercel.app)

---

**Krikbuzz Live — Bringing cricket, real-time engineering and artificial intelligence together.**