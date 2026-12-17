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

```
NAME                    IMAGE                                                                     COMMAND                  SERVICE   CREATED       STATUS                 PORTS
study-tracker-api-1     study-tracker-api                                                         "docker-entrypoint.s???"   api       2 hours ago   Up 2 hours (healthy)   3000/tcp
study-tracker-mongo-1   mongo:8                                                                   "docker-entrypoint.s???"   mongo     2 hours ago   Up 2 hours (healthy)   27017/tcp
study-tracker-nginx-1   sha256:891f911cdb338d48c49a310a11ffc205eec3cc0dfc8cbf1a04d01c5074bee10b   "/docker-entrypoint.???"   nginx     2 hours ago   Up 2 hours             0.0.0.0:8080->80/tcp, [::]:8080->80/tcp

```

### 2. Error responses (one per row of the error table)

Malformed JSON:

```bash
curl -i -X POST $URL/api/courses -H 'Content-Type: application/json' -d '{"name": "Web",'
```

```
HTTP/1.1 400 Bad Request
Server: nginx
Date: Thu, 17 Dec 2026 10:58:43 GMT
Content-Type: application/json; charset=utf-8
Content-Length: 62
Connection: keep-alive
ETag: W/"3e-ycvN36yBwA8c2rNljjQRIaoE0aU"

{"error":{"status":400,"message":"Invalid JSON","details":[]}}
```

Malformed id:

```bash
curl -i $URL/api/tasks/not-an-id
```

```
HTTP/1.1 400 Bad Request
Server: nginx
Date: Thu, 17 Dec 2026 11:10:50 GMT
Content-Type: application/json; charset=utf-8
Content-Length: 60
Connection: keep-alive
ETag: W/"3c-511dA2u3Ca9vKVLS5zcMU2KqMBo"

{"error":{"status":400,"message":"Invalid id","details":[]}}

```

Unknown id:

```bash
curl -i $URL/api/tasks/507f1f77bcf86cd799439011
```

```
HTTP/1.1 404 Not Found
Server: nginx
Date: Thu, 17 Dec 2026 11:00:33 GMT
Content-Type: application/json; charset=utf-8
Content-Length: 89
Connection: keep-alive
ETag: W/"59-RE385635KMWcxlLkZob1yzNOsl4"

{"error":{"status":404,"message":"Task 507f1f77bcf86cd799439011 not found","details":[]}}

```

Validation failure:

```bash
curl -i -X POST $URL/api/tasks -H 'Content-Type: application/json' \
  -d "{\"title\": \"\", \"course\": \"$WEB_ID\", \"status\": \"later\"}"
```

```
HTTP/1.1 404 Not Found
Server: nginx
Date: Thu, 17 Dec 2026 11:14:38 GMT
Content-Type: application/json; charset=utf-8
Content-Length: 89
Connection: keep-alive
ETag: W/"59-RE385635KMWcxlLkZob1yzNOsl4"

{"error":{"status":404,"message":"Task 507f1f77bcf86cd799439011 not found","details":[]}}

```

```bash
curl -i -X POST $URL/api/courses -H 'Content-Type: application/json' \
  -d '{"name": "Web Programming again", "code": "web101"}'
```

```
HTTP/1.1 409 Conflict
Server: nginx
Date: Thu, 17 Dec 2026 11:16:06 GMT
Content-Type: application/json; charset=utf-8
Content-Length: 124
Connection: keep-alive
ETag: W/"7c-6V52S42LlNviXr9TpLesZoBO/so"

{"error":{"status":409,"message":"Duplicate value","details":[{"field":"code","message":"code \"WEB101\" already exists"}]}}

```

Deleting a course that still has tasks:

```
curl.exe -i -X DELETE "$URL/api/courses/$WEB_ID"
```

```
HTTP/1.1 404 Not Found
Server: nginx
Date: Thu, 17 Dec 2026 11:17:06 GMT
Content-Type: application/json; charset=utf-8
Content-Length: 77
Connection: keep-alive
ETag: W/"4d-+GZNmL0oEqnwqqZTLopQyUMAKx4"

{"error":{"status":404,"message":"Cannot DELETE /api/courses/","details":[]}}

```

Unknown URL:

```bash
curl -i $URL/api/nothing-here
```

```
HTTP/1.1 404 Not Found
Server: nginx
Date: Thu, 17 Dec 2026 11:18:17 GMT
Content-Type: application/json; charset=utf-8
Content-Length: 78
Connection: keep-alive
ETag: W/"4e-YtqPbnatOX5SXxP5BKKy9a83GN4"

{"error":{"status":404,"message":"Cannot GET /api/nothing-here","details":[]}}
```

### 3. Task listing

```bash
curl -s "$URL/api/tasks?status=todo"
curl -s "$URL/api/tasks?course=$WEB_ID"
curl -s "$URL/api/tasks?limit=2&page=2"
```

```
{"items":[{"title":"Configure the nginx reverse proxy","course":{"code":"OPS301","name":"DevOps Basics","id":"6b239f3aa957b69dbf783b4a"},"__v":0,"createdAt":"2026-12-17T08:37:14.468Z","dueDate":"2026-12-21T00:00:00.000Z","status":"todo","updatedAt":"2026-12-17T08:37:14.468Z","id":"6b239f3aa957b69dbf783b51"},{"title":"Practise aggregation queries","course":{"code":"DB201","name":"Databases","id":"6b239f3aa957b69dbf783b49"},"__v":0,"createdAt":"2026-12-17T08:37:14.464Z","dueDate":"2026-12-22T00:00:00.000Z","status":"todo","updatedAt":"2026-12-17T08:37:14.464Z","id":"6b239f3aa957b69dbf783b4e"},{"course":{"code":"WEB101","name":"Web Programming","id":"6b239f3aa957b69dbf783b48"},"title":"Write the README","__v":0,"createdAt":"2026-12-17T08:37:14.463Z","dueDate":"2026-12-24T00:00:00.000Z","status":"todo","updatedAt":"2026-12-17T08:37:14.463Z","id":"6b239f3aa957b69dbf783b4d"}],"page":1,"limit":10,"total":3}

{"error":{"status":400,"message":"Invalid query parameter","details":[{"field":"course","message":"course must be a valid id"}]}}

{"items":[{"course":{"code":"DB201","name":"Databases","id":"6b239f3aa957b69dbf783b49"},"title":"Design the course/task schema","__v":0,"createdAt":"2026-12-17T08:37:14.465Z","status":"done","updatedAt":"2026-12-17T08:37:14.465Z","id":"6b239f3aa957b69dbf783b4f"},{"title":"Practise aggregation queries","course":{"code":"DB201","name":"Databases","id":"6b239f3aa957b69dbf783b49"},"__v":0,"createdAt":"2026-12-17T08:37:14.464Z","dueDate":"2026-12-22T00:00:00.000Z","status":"todo","updatedAt":"2026-12-17T08:37:14.464Z","id":"6b239f3aa957b69dbf783b4e"}],"page":2,"limit":2,"total":7}

```

## Reasoning questions

1. **Why are `app.js` and `server.js` separate files?**
app.js only builds the app: which middleware, routers and error handler it has. server.js does the "real world" work: it connects to MongoDB first, and only then starts listening on a port.

2. **Why must the error-handling middleware be registered last? What would happen if it were registered before the routers?**
Express runs middleware in the order you register it. When an error happens, Express skips forward to the next error handler after that point. If yours sat before the routers, errors from the routes would never reach it.

3. **Why does refreshing the browser on `/courses/:id` return `404` when the server only serves files, and how does `try_files` fix it?**
Refresh on /courses/:id, and how try_files fixes it
React Router changes the URL in the browser without asking the server; there's no real file called /courses/123. When you refresh, the browser asks the server for that path, and a plain file server finds no such file, so it answers 404. try_files $uri $uri/ /index.html says: "if there's no matching file, send index.html". The React app then loads, reads the URL, and shows the right page.

4. **Why does the API connect to `mongo:27017` inside Compose, and why would `localhost:27017` fail?**
Each container is like its own small computer, so inside the API container, localhost means the API container itself, and there's no database there.

5. **Why must the database have no published port? Why is a firewall rule on the host not a reliable protection for a port that a container publishes?**
Only the API needs to reach the database, and it does that over the internal Compose network. Publishing the port would expose the database to the internet, where attackers constantly scan for open MongoDB servers. A host firewall like ufw doesn't reliably protect it, because Docker adds its own network rules for published ports, and those let traffic reach the container without passing through the firewall's normal rules. So the port can be open even when ufw says it's blocked.

6. **Serving the React build from Express vs. from nginx: for which kind of project would you choose each?**
With Express, one server does everything. It's simpler, with fewer containers, which is good for small apps, prototypes, or a school project on one small server. nginx is built for serving files and is much faster at it. It also handles caching, compression, HTTPS and proxying to one or more backends, and it leaves Node free to do only API work. Choose nginx for real production apps with more traffic or several services, and Express when simplicity matters most.

7. **What is the difference between `docker compose down` and `docker compose down -v`?**
docker compose down vs docker compose down -v
down stops and removes the containers and the network, but keeps the named volumes, so your database data survives the next up. down -v also deletes the volumes, so the database starts completely empty. You'd use that only when you really want a fresh start.
---

## Self-study

### Waiting for MongoDB in Compose

`depends_on` on its own only waits until the mongo container has *started*, not until MongoDB accepts connections. A `healthcheck` runs a command inside the container at intervals (here `mongosh ... ping`) and marks it `healthy` when it succeeds. With `depends_on: condition: service_healthy`, Compose starts the API only after that. I used this approach, plus a safety net: if the connection still fails, `server.js` exits with code 1 and `restart: unless-stopped` starts it again.

### Pagination with Mongoose

`sort({ createdAt: -1, _id: -1 })` gives a stable order, newest first. `skip((page - 1) * limit)` jumps over the earlier pages and `limit(limit)` returns one page. `countDocuments(filter)` returns the total for the same filter, so the client can work out the number of pages; I run both queries in parallel with `Promise.all`. `limit` needs a maximum (50), otherwise a client could request millions of documents at once and overload the server and the database.

### Compose environment handling

`${VARIABLE}` interpolation replaces values inside `compose.yaml` itself, using the root `.env` file, which Compose reads automatically (`${X:-default}` sets a default, `${X:?message}` stops if it is missing). `environment:` sets variables inside the container. `env_file:` loads a whole file of variables into the container. I used the root `.env` with interpolation into `environment:`, so each container gets only the variables it needs and no `.env` file ends up in an image.