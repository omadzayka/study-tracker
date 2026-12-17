# Study Tracker

A small application for organising study work: **courses** group **tasks**, and each task is `todo`, `doing` or `done`.

The stack runs with one command:

```
browser ──► nginx (client build + reverse proxy, port ${HTTP_PORT}) ──/api/──► api (Express 5) ──► mongo (MongoDB 8, auth on)
```

| Part | Technology |
| --- | --- |
| Client | React 19, React Router, Vite, Fetch API (`client/src/api/`) |
| Web server | nginx 1.30: serves the build, `try_files` fallback, proxies `/api/` |
| API | Node.js 26 LTS, Express 5, one router per resource, one central error handler |
| Database | MongoDB 8 (official `mongo` image) with Mongoose 9, data in a named volume |

---

## Quick start (Docker Compose)

```bash
git clone <your-repo-url> study-tracker
cd study-tracker
cp .env.example .env          # then edit .env and set a real user and password
docker compose up -d --build
docker compose exec api node seed.js   # optional sample data (safe to run again)
```

Open **http://localhost:8080** (or the `HTTP_PORT` you set).

Stop with `docker compose down` (data is kept) or `docker compose down -v` (data is deleted).

## Development without Docker

You need Node.js 24+ (26 LTS recommended) and a MongoDB you can reach (a local install, or a throwaway container such as `docker run -d --name st-mongo -p 127.0.0.1:27017:27017 mongo:8`, which is for development only).

```bash
# API
cd server
cp .env.example .env      # set MONGODB_URI
npm install
npm run seed              # optional
npm run dev               # node --watch --env-file=.env server.js  → http://localhost:3000

# Client (second terminal)
cd client
npm install
npm run dev               # http://localhost:5173, Vite proxies /api to localhost:3000
```

### How the environment file is loaded: `node --env-file`

I chose Node's built-in **`--env-file`** option instead of `dotenv`:

- It is built into Node.js (stable since Node 20.6+), so there is **no extra dependency** and no `import 'dotenv/config'` line in the code.
- Loading the file is a decision of **how the process is started** (`npm run dev`), not of the application code. `config.js` only reads `process.env`, so the same code works unchanged in the container, where **Compose supplies the variables** and there is no `.env` file in the image (`.dockerignore` excludes it and the image starts with plain `node server.js`).
- `--env-file` fails loudly if the file is missing in development, which is what I want.

---

## Project structure

```
compose.yaml           three services: nginx, api, mongo (only nginx publishes a port)
.env.example           every Compose variable, with placeholders
server/
  config.js            the ONLY file that reads process.env (frozen, converted, validated)
  app.js               builds the Express app: json parser, routers, notFound, errorHandler
  server.js            connects to MongoDB, THEN listens on 0.0.0.0; graceful shutdown
  models/              Course.js, Task.js, toJSON.js (shared transform: id, no _id/__v)
  routes/              courses.js, tasks.js (one router per resource), pick.js
  middleware/          HttpError.js, notFound.js, errorHandler.js
  seed.js              idempotent sample data (upserts by natural key)
  Dockerfile           node:26-alpine, npm ci --omit=dev, runs as user `node`
client/
  src/api/             request.js (fetch wrapper), courses.js, tasks.js
  src/hooks/           useTasks.js
  src/components/      TaskList, TaskForm, CourseList, CourseForm, Pagination, ...
  src/pages/           TasksPage (/), CoursePage (/courses/:id), NotFoundPage
  nginx.conf           try_files fallback + /api/ reverse proxy
  Dockerfile           multi-stage: node build stage → nginx with only dist/ + nginx.conf
```

## API

| Method and path | Success | Errors |
| --- | --- | --- |
| `GET /api/courses` | `200` | |
| `GET /api/courses/:id` | `200` | `400`, `404` |
| `POST /api/courses` | `201` | `400`, `409` |
| `PATCH /api/courses/:id` | `200` | `400`, `404`, `409` |
| `DELETE /api/courses/:id` | `204` | `400`, `404`, `409` (course still has tasks) |
| `GET /api/tasks?status=&course=&page=&limit=` | `200` | `400` |
| `GET /api/tasks/:id` | `200` | `400`, `404` |
| `POST /api/tasks` | `201` | `400`, `404` (unknown course) |
| `PATCH /api/tasks/:id` | `200` | `400`, `404` |
| `DELETE /api/tasks/:id` | `204` | `400`, `404` |
| `GET /api/health` | `200` / `503` | used by the Compose healthcheck |

Every error has the same shape:

```json
{ "error": { "status": 400, "message": "Validation failed", "details": [ { "field": "title", "message": "title is required" } ] } }
```

`details` is always present (an empty array when there is nothing to add). For a `500` the client only gets `"Internal server error"`; the full error is logged by the API (`docker compose logs api`).

Notes on the design:

- Fields a client may not set (`id`, `createdAt`, `updatedAt`, anything unknown) are dropped by `routes/pick.js` before they reach Mongoose.
- Updates use `runValidators: true`, so the same schema rules apply to `PATCH`.
- A duplicate course `code` is detected by the **unique index** (MongoDB error `11000`), not by a lookup before the insert; `server.js` waits for `Course.init()` so the index exists before the first request.
- `POST /api/tasks` validates the task first (`400`), then checks that the course exists (`404`). `DELETE /api/courses/:id` refuses (`409`) while tasks point to the course.
- Known limit: the course check and the insert are two separate operations. Two requests at exactly the same moment (deleting a course while creating a task for it) could still slip through; closing that gap completely needs a MongoDB transaction, which requires a replica set.

---

## Testing evidence

> All commands are run from the project root against the Compose stack on `http://localhost:8080`, after `docker compose exec api node seed.js`.
> Replace each "paste output" block with the real output from your terminal.

Helper variables used below (needs `jq`; otherwise copy the ids from `curl -s localhost:8080/api/courses` by hand):

```bash
URL=http://localhost:8080
WEB_ID=$(curl -s $URL/api/courses | jq -r '.[] | select(.code=="WEB101") | .id')
echo $WEB_ID
```

### 1. Published ports

```bash
docker compose ps
```

```text
(paste output: only the nginx line shows 0.0.0.0:8080->80/tcp; api and mongo show only their internal ports)
```

### 2. Error responses (one per row of the error table)

Malformed JSON:

```bash
curl -i -X POST $URL/api/courses -H 'Content-Type: application/json' -d '{"name": "Web",'
```

```text
(paste output: HTTP/1.1 400 ... "Invalid JSON")
```

Malformed id:

```bash
curl -i $URL/api/tasks/not-an-id
```

```text
(paste output: 400 "Invalid id")
```

Unknown id:

```bash
curl -i $URL/api/tasks/507f1f77bcf86cd799439011
```

```text
(paste output: 404)
```

Validation failure:

```bash
curl -i -X POST $URL/api/tasks -H 'Content-Type: application/json' \
  -d "{\"title\": \"\", \"course\": \"$WEB_ID\", \"status\": \"later\"}"
```

```text
(paste output: 400 "Validation failed" with details for title and status)
```

Duplicate course code (the code is upper-cased, so `web101` collides with `WEB101`):

```bash
curl -i -X POST $URL/api/courses -H 'Content-Type: application/json' \
  -d '{"name": "Web Programming again", "code": "web101"}'
```

```text
(paste output: 409 "Duplicate value")
```

Deleting a course that still has tasks:

```bash
curl -i -X DELETE $URL/api/courses/$WEB_ID
```

```text
(paste output: 409)
```

Unknown URL:

```bash
curl -i $URL/api/nothing-here
```

```text
(paste output: 404 "Cannot GET /api/nothing-here")
```

### 3. Task listing

```bash
curl -s "$URL/api/tasks?status=todo"
curl -s "$URL/api/tasks?course=$WEB_ID"
curl -s "$URL/api/tasks?limit=2&page=2"
```

```text
(paste output of the three commands)
```

### 4. Persistence

```bash
curl -s -X POST $URL/api/tasks -H 'Content-Type: application/json' \
  -d "{\"title\": \"Survives a restart\", \"course\": \"$WEB_ID\"}"
docker compose down
docker compose up -d
sleep 10
curl -s "$URL/api/tasks?course=$WEB_ID&limit=1"
```

```text
(paste output: the task is still there after down/up)
```

`docker compose down -v` would also have deleted the named volume `mongo-data`, so the database, including this task, would have been gone.

### 5. Client refresh

(Describe or add a screenshot: open http://localhost:8080, click a course, press F5 on `/courses/<id>`: the course page loads again instead of a 404, because nginx answers the path with `index.html`.)

### 6. A deliberate failure

```bash
docker compose stop api
curl -i $URL/api/tasks
docker compose start api
```

```text
(paste output)
```

(Explain the status code you received here. See the hints in the notes.)

### 7. MongoDB requires authentication

```bash
# without credentials: the command is refused
docker compose exec mongo mongosh --quiet --eval 'db.getSiblingDB("study-tracker").tasks.countDocuments()'

# with credentials (read from the container's own environment, so the password is not typed on the command line)
docker compose exec mongo sh -c 'mongosh --quiet -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin --eval "db.getSiblingDB(\"study-tracker\").tasks.countDocuments()"'
```

```text
(paste output: first "MongoServerError: Command aggregate requires authentication", then a number)
```

---

## Reasoning questions

*(Answer in your own words, 2–5 sentences each.)*

1. **Why are `app.js` and `server.js` separate files?**

2. **Why must the error-handling middleware be registered last? What would happen if it were registered before the routers?**

3. **Why does refreshing the browser on `/courses/:id` return `404` when the server only serves files, and how does `try_files` fix it?**

4. **Why does the API connect to `mongo:27017` inside Compose, and why would `localhost:27017` fail?**

5. **Why must the database have no published port? Why is a firewall rule on the host not a reliable protection for a port that a container publishes?**

6. **Serving the React build from Express vs. from nginx: for which kind of project would you choose each?**

7. **What is the difference between `docker compose down` and `docker compose down -v`?**

---

## Self-study

*(3–5 lines each, in your own words.)*

### Waiting for MongoDB in Compose

### Pagination with Mongoose

### Compose environment handling
