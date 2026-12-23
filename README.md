# 🏏 Krikbuzz Live

An AI-powered, real-time cricket match centre featuring live scores, ball-by-ball commentary, over predictions, leaderboards, fan chat and an intelligent cricket assistant.

Krikbuzz Live provides a responsive cricket experience powered by WebSockets, PostgreSQL and generative AI.

The application runs an always-live simulated T20 match between Bengaluru Strikers and Mumbai Thunder.

---

## 🚀 Features

### Live Match Centre
- Real-time cricket scoreboard.
- Ball-by-ball delivery updates.
- Runs, wickets, overs and run rate calculations.
- Automatic innings and match transitions.
- Continuous cricket match simulation.
- Persistent delivery history.

### Real-Time WebSocket Communication
- Live delivery broadcasting to connected fans.
- Sequence-based ball tracking.
- Automatic reconnection.
- Missed delivery replay.
- Duplicate delivery prevention.

### Authentication and Authorization
- User signup and login.
- JWT-based authentication.
- bcrypt password hashing.
- Fan and admin roles.
- Protected API endpoints.
- Admin-only manual simulation.

### Predictions and Leaderboard
- Predict the runs scored in an upcoming over.
- Three prediction buckets: 0–5, 6–10 and 11+.
- Automatic prediction locking.
- Duplicate prediction prevention.
- Automatic points calculation.
- Real-time leaderboard updates.

### Fan Chat
- Real-time match-based chat.
- Persistent message history.
- Five-message-per-ten-second rate limiting.
- AI-powered abuse detection.
- Automatic rejection of abusive messages.

### AI-Powered Features
- AI ball-by-ball commentary.
- Ask the Match assistant.
- Database-grounded statistical answers.
- Refusal of unsupported questions.
- AI-powered chat moderation.
- Automatic innings summaries containing three verified highlights.

### Responsive User Interface
- Mobile-first dashboard.
- Live connection indicators.
- Loading, empty and error states.
- Keyboard-accessible forms.
- Responsive dark-themed interface.

---

## 🛠️ Technology Stack

| Category | Technology |
|----------|------------|
| Frontend | React, TypeScript, Vite |
| Backend | Node.js, Express, TypeScript |
| Database | PostgreSQL (Neon) |
| Real-time Communication | WebSocket (`ws`) |
| AI Provider | Groq |
| AI Model | GPT-OSS 20B |
| Authentication | JWT |
| Password Security | bcryptjs |
| Input Validation | Zod |
| HTTP Security | Helmet, CORS |
| Testing | Node.js Test Runner |
| Version Control | Git and GitHub |

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    A[React Frontend] <-->|REST API| B[Express Backend]
    A <-->|WebSocket| C[WebSocket Hub]

    D[Ball Simulator] --> E[Cricket Engine]
    E --> F[Match Service]

    B --> F
    F --> G[(PostgreSQL)]
    F --> C

    B --> H[Authentication Service]
    B --> I[Prediction Service]
    B --> J[Chat Service]
    B --> K[Ask the Match]

    H --> G
    I --> G
    J --> G
    K --> G

    L[AI Commentary Worker] --> G
    L --> M[Groq LLM]
    L --> C

    K --> M
    J --> M

    F --> N[Innings Summary Service]
    N --> M
    N --> G
    N --> C
```

---

## 📂 Project Structure

```text
krikbuzz-live/
│
├── backend/
│   ├── database/
│   │   ├── schema.sql
│   │   └── 002_innings_summaries.sql
│   │
│   ├── src/
│   │   ├── config/
│   │   │   └── db.ts
│   │   │
│   │   ├── engine/
│   │   │   ├── batting.ts
│   │   │   ├── cricket.ts
│   │   │   ├── delivery.ts
│   │   │   ├── matchEngine.ts
│   │   │   ├── prediction.ts
│   │   │   └── teams.ts
│   │   │
│   │   ├── middleware/
│   │   │   └── auth.ts
│   │   │
│   │   ├── routes/
│   │   │   ├── auth.ts
│   │   │   └── matches.ts
│   │   │
│   │   ├── services/
│   │   │   ├── aiService.ts
│   │   │   ├── askService.ts
│   │   │   ├── chatService.ts
│   │   │   ├── commentaryService.ts
│   │   │   ├── commentaryWorker.ts
│   │   │   ├── matchService.ts
│   │   │   ├── moderationService.ts
│   │   │   ├── predictionService.ts
│   │   │   └── summaryService.ts
│   │   │
│   │   ├── simulator/
│   │   │   └── ballSimulator.ts
│   │   │
│   │   ├── websocket/
│   │   │   └── hub.ts
│   │   │
│   │   ├── migrate.ts
│   │   ├── migrate-summary.ts
│   │   ├── seed.ts
│   │   ├── seed-admin.ts
│   │   └── server.ts
│   │
│   ├── .env.example
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── AuthPanel.tsx
│   │   │   ├── Scoreboard.tsx
│   │   │   ├── BallFeed.tsx
│   │   │   ├── PredictionPanel.tsx
│   │   │   ├── Leaderboard.tsx
│   │   │   ├── ChatPanel.tsx
│   │   │   ├── AskPanel.tsx
│   │   │   └── SummaryPanel.tsx
│   │   │
│   │   ├── hooks/
│   │   │   └── useLiveMatch.ts
│   │   │
│   │   ├── services/
│   │   │   └── api.ts
│   │   │
│   │   ├── App.tsx
│   │   └── App.css
│   │
│   └── package.json
│
├── .gitignore
└── README.md
```

---

## ⚙️ Installation and Setup

### Prerequisites

- Node.js 22 or compatible version
- npm
- Git
- PostgreSQL database
- Groq API key

### 1. Clone the Repository

```bash
git clone https://github.com/shreyas-sv1/krikbuzz-live.git
cd krikbuzz-live
```

### 2. Install Backend Dependencies

```bash
cd backend
npm install
```

### 3. Configure Environment Variables

Create a `.env` file inside the backend directory using `.env.example` as a reference.

```env
PORT=8080

DATABASE_URL="your_postgresql_connection_string"

JWT_SECRET="your_secure_jwt_secret"

ADMIN_EMAIL="your_admin_email"
ADMIN_PASSWORD="your_secure_admin_password"

AI_API_KEY="your_groq_api_key"
AI_BASE_URL="https://api.groq.com/openai/v1"
AI_MODEL="openai/gpt-oss-20b"
```

Generate a secure JWT secret:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Never commit the actual `.env` file or expose API keys.

### 4. Initialize the Database

Run the following commands from the backend directory:

```bash
npm run db:check
npx tsx src/migrate.ts
npx tsx src/migrate-summary.ts
npx tsx src/seed.ts
npx tsx src/seed-admin.ts
```

These commands prepare the database schema, demo match and administrator account.

Run the initialization scripts against the intended development database.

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

Open a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend URL:

```text
http://localhost:5173
```

The frontend API configuration is centralized in `frontend/src/services/api.ts`.

---

## 📡 API Documentation

### Authentication APIs

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/signup` | Register a new fan |
| POST | `/api/auth/login` | Authenticate a user |
| GET | `/api/auth/me` | Get authenticated user |

### Match APIs

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Server health check |
| GET | `/api/matches` | Retrieve available matches |
| GET | `/api/matches/:id/balls?since=0` | Retrieve ball history |
| POST | `/api/matches/:id/simulate` | Admin-only manual ball simulation |

### Prediction APIs

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/matches/:id/prediction-window` | Retrieve available prediction window |
| POST | `/api/matches/:id/predictions` | Submit an over prediction |
| GET | `/api/matches/:id/leaderboard` | Retrieve leaderboard |

### Chat and AI APIs

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/matches/:id/chat` | Retrieve recent chat messages |
| POST | `/api/matches/:id/chat` | Send a moderated chat message |
| POST | `/api/matches/:id/ask` | Ask an AI cricket question |
| GET | `/api/matches/:id/summaries` | Retrieve AI innings summaries |

The always-live demo match ID is `demo`.

### Authentication Header

Protected endpoints require a bearer token.

```http
Authorization: Bearer <JWT_TOKEN>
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
  "question": "Who is the top scorer?"
}
```

Example response:

```json
{
  "answer": "The top scorer(s) in this match cycle: Dev Shah, with 67 runs."
}
```

The actual answer depends on the stored live match data.

### HTTP Error Codes

| Status Code | Meaning |
|-------------|---------|
| 400 | Invalid request |
| 401 | Authentication required or invalid credentials |
| 403 | Insufficient permissions |
| 409 | Duplicate prediction or prediction window closed |
| 422 | Message blocked by moderation |
| 429 | Rate limit exceeded |
| 503 | AI service temporarily unavailable |

---

## 🔌 WebSocket Communication

WebSocket endpoint:

```text
ws://localhost:8080/ws?matchId=demo&since=0
```

### Example Ball Event

```json
{
  "type": "ball",
  "matchId": "demo",
  "seq": 48,
  "cycle": 1,
  "innings": 1,
  "over": 8,
  "batter": "Rohan Sharma",
  "bowler": "Harish Yadav",
  "batterRuns": 4,
  "extras": 0,
  "totalRuns": 4,
  "isWicket": false,
  "isLegal": true,
  "score": {
    "runs": 66,
    "wickets": 4,
    "legalBalls": 46,
    "overs": "7.4",
    "runRate": 8.61
  },
  "commentary": null
}
```

### Supported WebSocket Events

| Event | Description |
|-------|-------------|
| `ball` | Live or replayed cricket delivery |
| `commentary` | AI-generated commentary update |
| `chat` | New fan chat message |
| `leaderboard` | Updated prediction leaderboard |
| `innings_summary` | AI-generated innings highlights |

### Reconnection Mechanism

Every delivery has a unique, increasing sequence number.

When a client disconnects, it retains the last successfully received sequence number.

For example, if a fan received ball 47 before disconnecting:

```text
ws://localhost:8080/ws?matchId=demo&since=47
```

The server retrieves all stored deliveries after sequence 47 and replays them in ascending order before continuing live delivery updates.

```mermaid
sequenceDiagram
    participant Fan
    participant WebSocket
    participant PostgreSQL

    Fan->>WebSocket: Connect with since=47
    WebSocket->>PostgreSQL: Retrieve missed balls
    PostgreSQL-->>WebSocket: Balls 48 onwards
    WebSocket-->>Fan: Ordered replay
    WebSocket-->>Fan: Continue live deliveries
```

The frontend detects duplicate deliveries and sequence gaps to maintain consistency.

---

## 🏏 Cricket Simulation Engine

The simulator continuously generates deliveries approximately every 2.5 seconds under normal operating conditions.

The cricket engine handles:

- Dot balls.
- Singles, doubles and triples.
- Fours and sixes.
- Wickets.
- Wides.
- No-balls.
- Batter strike rotation.
- Bowling rotation.
- Innings transitions.
- Chase targets.
- Repeating match cycles.

Only legal deliveries contribute to the over count.

For example:

```text
7.4 overs = 7 completed overs + 4 legal deliveries
```

Run rate is calculated using:

```text
Run Rate = (Total Runs × 6) / Legal Balls
```

Match updates and delivery persistence are handled transactionally to maintain scoreboard consistency.

---

## 🎯 Prediction System

Fans predict the number of runs scored in an upcoming over.

### Prediction Buckets

| Bucket | Runs |
|--------|------|
| 0–5 | Between 0 and 5 runs |
| 6–10 | Between 6 and 10 runs |
| 11+ | 11 or more runs |

### Scoring Rules

| Prediction Accuracy | Points |
|---------------------|--------|
| Correct bucket | 10 |
| Adjacent bucket | 3 |
| Incorrect non-adjacent bucket | 0 |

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

---

## 🤖 AI Integration

Krikbuzz Live uses the Groq API to provide intelligent cricket features.

### 1. AI Ball-by-Ball Commentary

The system generates short commentary using actual delivery information.

```mermaid
flowchart TD
    A[Generate delivery] --> B[Store in PostgreSQL]
    B --> C[Broadcast ball immediately]
    B --> D[Background commentary worker]
    D --> E[Generate AI commentary]
    E --> F[Validate AI response]
    F --> G[Store commentary]
    G --> H[Broadcast commentary update]
```

The commentary worker processes deliveries in batches to reduce API usage.

AI processing takes place independently of the live simulator, ensuring that AI response delays do not block the critical ball broadcast path.

The system validates commentary sequence numbers and response structure. The model is instructed to use supplied delivery facts only, although prompt restrictions alone cannot guarantee perfect factual accuracy.

Continuous AI commentary generation depends on available provider quotas.

### 2. Ask the Match

Fans can ask questions such as:

- Who is the top scorer?
- What is the current score?
- What is the run rate?
- How many wickets have fallen?
- What is the target?
- How many boundaries have been scored?

```mermaid
flowchart TD
    A[Fan asks a question] --> B[AI intent classification]
    B --> C{Supported question?}
    C -->|No| D[Refuse unavailable information]
    C -->|Yes| E[Query PostgreSQL]
    E --> F[Calculate verified statistics]
    F --> G[Return grounded answer]
```

### How AI Hallucinations Are Prevented

- The LLM is used for intent classification.
- Actual statistics are retrieved from PostgreSQL.
- Numerical answers are generated using deterministic templates.
- The AI cannot execute arbitrary SQL.
- Unsupported questions are refused.
- Player names, runs and wickets are obtained from stored delivery data.

This architecture prevents the LLM from inventing numerical statistics in supported answer paths.

### 3. AI Chat Moderation

Messages are classified into two categories:

- `ALLOW`
- `BLOCK`

The moderation system detects abusive language, harassment, hate speech, threats and inappropriate content.

Blocked messages return HTTP status `422` and are not stored or broadcast.

If the AI provider is unavailable, the backend temporarily rejects the message rather than publishing unmoderated content.

### 4. AI Innings Summary

When an innings ends:

1. The backend retrieves stored deliveries.
2. PostgreSQL calculates innings statistics.
3. AI selects three important highlights.
4. The server validates the selected facts.
5. The summary is stored in PostgreSQL.
6. The summary is broadcast to connected fans.

Example:

```text
Mumbai Thunder finished on 149/2 in 20.0 overs.

• Top scorer: Dev Shah, with 67 runs.
• The innings included 9 fours and 5 sixes.
```

---

## 🗄️ Database Design

The application uses PostgreSQL for persistent storage.

| Table | Purpose |
|-------|---------|
| `users` | User accounts and roles |
| `matches` | Current match state |
| `balls` | Sequenced cricket deliveries |
| `predictions` | Fan predictions and awarded points |
| `chat_messages` | Moderated fan chat history |
| `innings_summaries` | Stored AI-generated innings highlights |

```mermaid
erDiagram
    USERS ||--o{ PREDICTIONS : submits
    USERS ||--o{ CHAT_MESSAGES : sends

    MATCHES ||--o{ BALLS : contains
    MATCHES ||--o{ PREDICTIONS : receives
    MATCHES ||--o{ CHAT_MESSAGES : hosts
    MATCHES ||--o{ INNINGS_SUMMARIES : generates
```

---

## 🧪 Testing

### Backend Unit Tests

```bash
cd backend
npm test
```

### Backend Production Build

```bash
npm run build
```

### Frontend Production Build

```bash
cd frontend
npm run build
```

### Database Connection Test

```bash
npm run db:check
```

### AI Connection Test

```bash
npx tsx src/test-ai.ts
```

### WebSocket Connection Test

```bash
npx tsx src/test-ws.ts 0
```

### WebSocket Reconnection Test

```bash
npx tsx src/test-ws.ts 47
```

Replace `47` with the actual last received sequence number.

### WebSocket Fan-out Test

```bash
npx tsx src/test-fanout.ts
```

### AI Summary Test

```bash
npx tsx src/test-summary.ts
```

### Testing Coverage

- Cricket overs and run rate calculations.
- Illegal delivery handling.
- Wicket counting.
- Sequence progression.
- Innings transitions.
- Prediction bucket scoring.
- Authentication and authorization.
- WebSocket replay.
- AI moderation.
- Grounded AI answers.
- Persistent innings summaries.

The final 50-client performance benchmark and comprehensive contract testing must be completed against the final deployment.

---

## 🔐 Security Features

- Password hashing using bcrypt.
- JWT-based authentication.
- Server-side role-based authorization.
- Environment variable-based secret management.
- Parameterized PostgreSQL queries.
- Input validation using Zod.
- HTTP security middleware using Helmet.
- Chat rate limiting.
- AI-powered content moderation.
- Database transaction locking.
- Unique database constraints.

Production deployment should restrict CORS to trusted origins, use HTTPS and secure WebSockets, protect public AI endpoints with rate limits and rotate exposed development credentials.

---

## 📈 Scalability

The current implementation uses a single backend instance.

To support approximately 100,000 concurrent fans, future architecture improvements include:

- Horizontal backend scaling.
- Redis pub/sub for multi-instance WebSocket broadcasting.
- Load balancing.
- A dedicated authoritative simulator.
- Distributed rate limiting.
- Background AI job queues.
- Database indexing and query optimization.
- WebSocket backpressure management.
- Monitoring and observability.

The primary scaling bottlenecks are expected to be WebSocket connection memory, outgoing network bandwidth and reconnect traffic.

---

## ✅ Requirements Checklist

| Requirement | Status |
|-------------|--------|
| M1 — Authentication and roles | Implemented |
| M2 — Live feed and persistent deliveries | Implemented |
| M3 — WebSocket fan-out and replay | Implemented; final load test pending |
| M4 — Predictions and leaderboard | Implemented |
| M5 — Fan chat and AI moderation | Implemented |
| M6 — AI commentary and grounded Q&A | Implemented |
| M7 — Responsive UI and accessibility basics | Implemented |
| G1 — Redis-based horizontal scaling | Planned |
| G2 — AI innings summary | Implemented |
| Bonus — PWA offline scorecard | Planned |
| Bonus — Voice Ask the Match | Planned |
| Bonus — Wicket notifications | Planned |

---

## 🔮 Future Enhancements

- Production deployment.
- Progressive Web App support.
- Offline scorecard viewing.
- Voice-powered Ask the Match.
- Wicket push notifications.
- Multiple simultaneous matches.
- Redis-based WebSocket scaling.
- Advanced match analytics.
- Durable background retries for failed AI summaries.
- Improved commentary backlog monitoring.

---

## 👨‍💻 Development Roadmap

| Day | Milestone |
|-----|-----------|
| Day 1 | Project setup, database, authentication, cricket engine and WebSocket communication |
| Day 2 | Over predictions, leaderboard, fan chat and responsive frontend |
| Day 3 | AI commentary, Ask the Match, AI moderation and innings summaries |
| Day 4 | Deployment, performance testing, security hardening, documentation and optional bonus features |

---

## 📌 Project Status

The core match centre and AI features are implemented.

Public deployment, sustained AI quota verification and final 50-client WebSocket performance testing are pending.

---

## 🔗 Repository

[GitHub — Krikbuzz Live](https://github.com/shreyas-sv1/krikbuzz-live)

---

**Krikbuzz Live — Bringing cricket, real-time engineering and artificial intelligence together.**
