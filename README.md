# Krikbuzz Live

A real-time, AI-powered cricket match centre built with React, TypeScript,
Node.js, Express, PostgreSQL and WebSockets.

Krikbuzz Live continuously simulates a T20 cricket match and delivers live scores,
ball-by-ball commentary, over predictions, leaderboards, fan chat, AI-powered
match questions and cricket milestone notifications.

## Live Demo

- Frontend: https://krikbuzz-live-pink.vercel.app
- Backend: https://krikbuzz-live-backend-uhbu.onrender.com
- Health API: https://krikbuzz-live-backend-uhbu.onrender.com/api/health

The demo match ID is `demo`.

## Features

### Authentication and Authorization

- Secure signup and login using JWT authentication.
- Password hashing using bcrypt.
- Server-enforced fan and admin roles.
- Admin-only manual ball simulation.
- Request validation and authentication rate limiting.

### Live Cricket Engine

- Continuously simulated T20 cricket matches.
- Target delivery interval of 2.5 seconds.
- Persistent, increasing delivery sequence numbers.
- Accurate runs, wickets, overs and run rates.
- Legal and illegal delivery handling.
- Automatic innings transitions and match cycles.

### Real-Time WebSocket Delivery

- Match-specific WebSocket broadcasting.
- Sequence-based delivery deduplication.
- Ordered historical replay on reconnection.
- Buffering of live deliveries during replay.
- Backpressure handling and automatic reconnection.

### Over Predictions

Fans predict the runs scored in an upcoming over:

- 0–5 runs
- 6–10 runs
- 11+ runs

Scoring:

| Prediction result | Points |
|---|---:|
| Correct bucket | 10 |
| Adjacent bucket | 3 |
| Incorrect distant bucket | 0 |

Predictions are locked once the over starts.
Database constraints prevent duplicate predictions.
Leaderboards update in real time after settlement.

### Fan Chat

- Real-time match-specific conversations.
- Persistent chat history.
- Maximum five message attempts per ten seconds.
- AI-assisted moderation.
- Abusive messages rejected with HTTP 422.
- Rate-limit violations rejected with HTTP 429.

### AI Features

- Asynchronous ball-by-ball AI commentary.
- Batched commentary generation.
- Grounded answers using stored match statistics.
- Refusal of unsupported statistical questions.
- AI-assisted chat moderation.
- Innings summaries containing three highlights.

Common statistical questions are answered using deterministic calculations
from PostgreSQL instead of relying on the language model to invent numbers.

### Progressive Web App

- Installable application.
- Generated and versioned service worker.
- Cached application assets.
- Offline access to the last saved scorecard and recent deliveries.
- Offline status indicator and last-updated timestamp.
- Automatic reconnection when internet access returns.

### Voice Ask the Match

Fans can use browser speech recognition to enter cricket questions.

Typed questions remain available when speech recognition is unsupported
or unavailable.

### Web Push Notifications

Authenticated fans can voluntarily subscribe to cricket milestone alerts.

Supported events:

- Wickets
- Half-centuries
- Centuries
- Five-wicket hauls

Notifications use the Web Push protocol, VAPID authentication and service workers.

Milestones are calculated using stored delivery data.
Notification dispatch is asynchronous and does not directly delay the live feed.

Expired subscriptions are removed automatically.
Database constraints prevent duplicate event dispatch.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript, Vite |
| Backend | Node.js, Express, TypeScript |
| Database | PostgreSQL on Neon |
| Real-time communication | Native WebSockets using ws |
| Authentication | JWT, bcrypt |
| Validation | Zod |
| Security | Helmet, CORS, rate limiting |
| AI provider | Groq |
| PWA | Web App Manifest, Service Worker, Local Storage |
| Push notifications | Web Push, VAPID |
| Testing | Node.js test runner, tsx |
| Deployment | Vercel, Render |
| Version control | Git, GitHub |

## System Architecture

```mermaid
flowchart TD
    Fan[React Web Client / PWA]
    API[Express REST API]
    WS[WebSocket Hub]
    Engine[Cricket Simulator]
    DB[(PostgreSQL)]
    AI[AI Services]
    Push[Web Push Service]
    SW[Browser Service Worker]

    Fan --> API
    WS --> Fan
    API --> DB
    Engine --> DB
    Engine --> WS
    DB --> AI
    AI --> DB
    AI --> WS
    API --> Push
    Engine --> Push
    Push --> SW
```

### Delivery Lifecycle

1. The simulator generates a cricket delivery.
2. The match row is locked in a database transaction.
3. The delivery is assigned its sequence number.
4. The ball and updated scoreboard are committed.
5. The WebSocket hub broadcasts the committed delivery.
6. Prediction settlements are reflected in the leaderboard.
7. Background workers handle commentary and milestone notifications.

The core delivery path does not wait for language-model responses or
external push notification requests.

## Reconnection and Replay

The client tracks its last processed delivery sequence.

For example, if a fan disconnects after ball 150 and reconnects after ball 158:

1. The client reconnects with `since=150`.
2. The server retrieves stored balls 151 through 158.
3. Deliveries are replayed in ascending sequence order.
4. Live deliveries generated during replay are buffered.
5. Buffered deliveries are flushed after historical replay.
6. Normal live updates resume.

The client ignores duplicates and reconnects if it detects a sequence gap.

## API Contracts

### Authentication

| Method | Endpoint |
|---|---|
| POST | `/api/auth/signup` |
| POST | `/api/auth/login` |
| GET | `/api/auth/me` |

Signup request:

```json
{
  "name": "Cricket Fan",
  "email": "fan@example.com",
  "password": "ExamplePassword123"
}
```

Successful authentication returns a token and user information.

Authenticated requests use:

```http
Authorization: Bearer <token>
```

### Match APIs

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Health check |
| GET | `/api/matches` | Available matches |
| GET | `/api/matches/:id/balls?since=0` | Ordered ball replay |
| GET | `/api/matches/:id/prediction-window` | Available prediction window |
| POST | `/api/matches/:id/predictions` | Submit prediction |
| GET | `/api/matches/:id/leaderboard` | Prediction leaderboard |
| GET | `/api/matches/:id/chat` | Chat history |
| POST | `/api/matches/:id/chat` | Submit chat message |
| POST | `/api/matches/:id/ask` | Ask a match question |
| GET | `/api/matches/:id/summaries` | Innings summaries |
| POST | `/api/matches/:id/simulate` | Admin-only simulation |

### Push Notification APIs

| Method | Endpoint |
|---|---|
| GET | `/api/matches/:id/push/public-key` |
| POST | `/api/matches/:id/push/subscribe` |
| POST | `/api/matches/:id/push/unsubscribe` |

### WebSocket

```text
wss://krikbuzz-live-backend-uhbu.onrender.com/ws?matchId=demo&since=0
```

Supported event types:

- `ball`
- `chat`
- `leaderboard`
- `commentary`
- `innings_summary`

## Database Design

PostgreSQL stores:

- Users and roles
- Match state
- Sequenced deliveries
- Predictions
- Chat messages
- AI innings summaries
- AI usage records
- Push subscriptions
- Notification events

Transactions, constraints and indexes protect data consistency and support
efficient replay and milestone calculations.

## Local Setup

### Prerequisites

- Node.js 22
- npm
- Git
- PostgreSQL database
- Groq API key for AI features

### Clone Repository

```bash
git clone https://github.com/shreyas-sv1/krikbuzz-live.git
cd krikbuzz-live
```

### Backend

```bash
cd backend
npm ci --include=dev
```

Create `backend/.env` using `backend/.env.example` as the configuration reference.

Configure the database connection, JWT secret, AI credentials and allowed
frontend origins.

For optional push notifications, generate a VAPID key pair:

```bash
npx web-push generate-vapid-keys --json
```

Configure `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT`.

Never commit real environment files, JWT secrets, API keys or private VAPID keys.

Initialize the database:

```bash
npm run db:migrate
npx tsx src/seed.ts
npx tsx src/seed-admin.ts
```

Configure admin credentials before running the admin seed script.

Start the backend:

```bash
npm run dev
```

Default backend URL:

```text
http://localhost:8080
```

### Frontend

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

Start the frontend:

```bash
npm run dev
```

Default frontend URL:

```text
http://localhost:5173
```

For PWA and service-worker testing, use a production build:

```bash
npm run build
npm run preview -- --port 5173
```

Use a separate development database when running the simulator locally.
Do not run another simulator against the same live production match database.

## Testing

### Unit Tests

```bash
cd backend
npm test
```

Latest results:

- Cricket engine: 8/8 passed
- Prediction scoring: 4/4 passed
- Cricket milestones: 9/9 passed
- Total: 21/21 passed

### Contract Tests

```bash
npm run test:contract
```

To test the deployed backend from PowerShell:

```powershell
$env:TEST_API_URL="https://krikbuzz-live-backend-uhbu.onrender.com"
npm run test:contract
```

To enable tests that create and modify test records:

```powershell
$env:TEST_WRITE="1"
npm run test:contract
Remove-Item Env:TEST_WRITE
```

Latest full regression:

- 17 tests passed.
- 0 failed.
- 1 skipped (normal AI-moderated chat).

An earlier production run passed all 18 contract tests.

### 50-Client WebSocket Fan-Out Test

```powershell
$env:TEST_API_URL="https://krikbuzz-live-backend-uhbu.onrender.com"
npm run test:fanout
```

Latest production test results:

| Metric | Result |
|---|---:|
| Concurrent clients | 50 |
| Deliveries tested | 10 |
| Total deliveries received | 500/500 |
| Sequence gaps | 0 |
| Maximum latency upper bound | 908.7 ms |
| Balls satisfying the 1-second target | 10/10 |

The test uses server clock calibration to account for timing differences
between the load-test client and backend.

Other production runs measured a maximum latency upper bound of 365.4 ms.
One earlier run experienced latency spikes, with 8/10 balls meeting the target.

These results describe measured test runs, not a production-scale SLA.

### Reconnection Test

```powershell
npm run test:ws -- 0 --verify
```

Verified production results:

- 3,893 historical deliveries replayed.
- Historical replay completed in approximately 2.55 seconds.
- 8 missed deliveries recovered after a 15-second disconnect.
- Zero sequence gaps.
- Live delivery resumed successfully.

### Push Notifications and PWA

Manually verified:

- Browser notification permission and subscription.
- Live push notification delivery.
- Offline scorecard reload.
- Automatic score recovery after reconnecting.

Milestone unit tests verify threshold-crossing and duplicate-prevention rules.

## Scaling to 100,000 Fans

The current implementation uses a single backend instance.

At large scale, the primary bottlenecks would include:

- WebSocket connection memory and CPU.
- Network bandwidth required for fan-out.
- Database load during simultaneous reconnections.
- Notification delivery throughput.
- AI API rate limits.

A production-scale architecture would introduce:

1. Multiple WebSocket gateway instances.
2. Redis Pub/Sub or a durable event-streaming system.
3. A single coordinated simulator or match event producer.
4. Distributed rate limiting.
5. Cached score snapshots and paginated replay.
6. Dedicated AI and notification workers.
7. Load balancing, horizontal scaling and monitoring.

## Known Limitations

- Render's free hosting plan can suspend the backend during inactivity,
  so the demo is not guaranteed to simulate continuously around the clock.
- AI commentary is subject to provider request and token quotas. When the
  available AI budget is exhausted, deterministic commentary may be used.
  AI-generated commentary for every delivery is not guaranteed 24/7.
- AI summaries and moderation depend on provider availability and quota.
- The current backend uses a single WebSocket instance. Redis-based
  multi-instance fan-out is a future improvement.
- Push notifications depend on browser support, user permission, internet
  connectivity and backend availability.
- Push delivery is best-effort. Failed notifications are not currently
  retried through a durable queue.
- The simulator treats all generated wickets as bowler-credited
  dismissals; individual dismissal types are not modelled.
- Voice recognition depends on browser and speech-service support.
- The system has been tested with 50 concurrent clients, not 100,000.

## Engineering Highlights

- Transactional match updates using PostgreSQL row locking.
- Reliable sequence-based WebSocket replay.
- Server-side prediction enforcement and idempotent settlement.
- Grounded statistical AI answers.
- Non-blocking commentary and milestone notifications.
- Persistent scorecard caching for offline fans.
- Automated unit tests and production contract tests.

## Author

Built as a full-stack developer project for the Krikbuzz Live challenge.
