# Study Tracker

A small application for organising study work. A **course** (for example "Web Programming") groups **tasks**, and every task has a status: `todo`, `doing` or `done`. The client lists tasks (filterable by status and by course, with pagination), creates, updates and deletes tasks and courses, and shows one course with its tasks on its own page.

The application runs as one containerised stack started with **one Docker Compose command**:

```
browser ──► nginx (port NGINX_PORT, the only published port)
              ├── /            the built React client (try_files falls back to index.html)
              └── /api/...  ──► api:3000  (Express 5, one router per resource)
                                   └──► mongo:27017  (MongoDB 8 with authentication, named volume)
```

This is a new, stand-alone repository (Assignment 12). It does not continue the Reading List code base.

## Running the Whole Stack from a Clean Clone

Requirements: Git and Docker Desktop (Docker Engine with Compose v2). Node.js is **not** needed for this way.

```bash
git clone https://github.com/eylulyerl2/study-tracker.git
cd study-tracker
copy .env.example .env          # macOS/Linux: cp .env.example .env
```

Open the root `.env` and replace every `change-me`:

| Variable | Example | Meaning |
|---|---|---|
| `NGINX_PORT` | `8080` | Port on the host where the application opens. I use `8088`, because another program uses 8080 on my computer. |
| `MONGO_ROOT_USERNAME` | `studyadmin` | Root user of MongoDB, created on the first start of the `mongo` container |
| `MONGO_ROOT_PASSWORD` | *a long random value* | Its password. Letters and digits only, because it is also put into the API's connection string |
| `MONGO_DATABASE` | `study-tracker` | Name of the application's database |

A random password can be generated in PowerShell with:

```powershell
-join ((48..57) + (65..90) + (97..122) | Get-Random -Count 24 | ForEach-Object { [char]$_ })
```

Then start everything, fill the database and open the application:

```bash
docker compose up -d --build
docker compose exec api node seed.js
```

Open **http://localhost:8080** (or the port you set in `NGINX_PORT`).

- `docker compose up -d --build` builds both images and starts the three services in the right order without any manual step: `mongo` first, then `api` once MongoDB's health check passes, then `nginx` once the API's health check passes.
- `docker compose exec api node seed.js` inserts 3 courses and 12 tasks. It can be run again at any time: existing courses and tasks are found by their natural key and left alone, so a second run inserts nothing.
- `docker compose down` stops and removes the containers but keeps the data in the named volume `study-tracker_mongo-data`.
- The MongoDB root user is created only when the volume is empty. If you change `MONGO_ROOT_PASSWORD` later, remove the old volume with `docker compose down -v` (this deletes all data) and start again.

## Running the Server and the Client without Docker (Development)

Requirements: Node.js (LTS) and npm. MongoDB still runs in Docker, as a separate development container without authentication, reachable only from this computer. It uses port 27018, so it cannot collide with another local MongoDB on 27017:

```bash
docker run -d --name study-tracker-dev-mongo -p 127.0.0.1:27018:27017 mongo:8
# later: docker start study-tracker-dev-mongo
```

**API (port 3000)**, in a first terminal:

```bash
cd server
npm install
copy .env.example .env          # macOS/Linux: cp .env.example .env
npm run seed
npm run dev
```

| Script | Command | Meaning |
|---|---|---|
| `npm run dev` | `node --watch --env-file=.env server.js` | Development: loads `server/.env`, restarts on every change |
| `npm start` | `node server.js` | Used in the container; the variables come from Compose |
| `npm run seed` | `node --env-file=.env seed.js` | Inserts the example courses and tasks (repeatable) |

**Client (port 5173)**, in a second terminal:

```bash
cd client
npm install
npm run dev
```

Open **http://localhost:5173**. The client only ever calls relative URLs such as `/api/tasks`. In development the **Vite proxy** (`client/vite.config.js`) forwards every `/api` request to `http://localhost:3000`; in the Compose stack nginx does the same job. The client code itself contains no host name and no port. `npm run lint` (oxlint) and `npm run build` check and build the client.

## Configuration

`server/config.js` is the **only** server file that reads `process.env` (`seed.js` imports it instead of reading the environment itself). It reads the environment once, converts and checks it, and exports one frozen object:

| Variable | Required | Default | Conversion and check |
|---|---|---|---|
| `MONGODB_URI` | **yes** | – | Trimmed; the server stops if it is missing |
| `PORT` | no | `3000` | Converted to a **number**; must be a whole number between 1 and 65535 |
| `NODE_ENV` | no | `development` | Must be `development`, `production` or `test` |

```js
export const config = Object.freeze({ port, nodeEnv, isProduction: nodeEnv === 'production', mongodbUri });
```

If a required variable is missing, the server names it and exits with a non-zero code before doing anything else:

```
PS C:\Users\erdin\Desktop\study-tracker\server> node --input-type=module -e "await import('./config.js')"; echo "exit code: $LASTEXITCODE"
Missing required environment variable(s): MONGODB_URI.
Without Docker: copy server/.env.example to server/.env and fill it in.
With Docker Compose: copy .env.example to .env in the project root and fill it in.
exit code: 1
```

With `server/.env` the port really is a number and the object cannot be changed:

```
PS C:\Users\erdin\Desktop\study-tracker\server> node --env-file=.env --input-type=module -e "const { config } = await import('./config.js'); console.log(config, Object.isFrozen(config), typeof config.port)"
{
  port: 3000,
  nodeEnv: 'development',
  isProduction: false,
  mongodbUri: 'mongodb://127.0.0.1:27018/study-tracker'
} true number
```

**Loader choice: Node's `--env-file` option, not `dotenv`.** `--env-file` is built into Node (no extra dependency), and it only appears in the npm scripts used for development (`dev`, `seed`). The application code never loads a file, so the same `server.js` works unchanged in the container, where Compose supplies the variables and no `.env` file exists inside the image (`npm start` is plain `node server.js`). With `dotenv`, the code would call `dotenv.config()` and silently find no file in the container; with `--env-file` the difference stays in the start command, where it belongs.

The two `.env.example` files (root for Compose, `server/` for development) list every variable with a placeholder and no real secret. The real `.env` files are listed in `.gitignore` and were never committed.

## File Organization

```
/study-tracker
├── compose.yaml              # The stack: nginx (only published port), api, mongo (auth, named volume, health checks)
├── .env.example              # Variables for Compose: NGINX_PORT, MONGO_ROOT_USERNAME/PASSWORD, MONGO_DATABASE
├── .gitignore                # node_modules/, .env, dist/, logs
├── README.md
├── server/
│   ├── models/
│   │   ├── toJSON.js         # The one shared toJSON transform: _id -> id, no __v
│   │   ├── Course.js         # name (2–80, trimmed), code (trimmed, upper case, unique), timestamps
│   │   └── Task.js           # title (1–120), course (ref, required), status (todo|doing|done), dueDate, timestamps
│   ├── routes/
│   │   ├── courses.js        # express.Router for /api/courses: list, one, create, PATCH, DELETE (409 while it has tasks)
│   │   └── tasks.js          # express.Router for /api/tasks: list with status/course filters and pagination, CRUD
│   ├── middleware/
│   │   ├── HttpError.js      # Error class with status, message and optional details
│   │   ├── errorHandler.js   # The one error handler (4 parameters): maps every error to { error: { status, message, details } }
│   │   ├── notFound.js       # Turns every unmatched URL into an HttpError(404)
│   │   └── validateId.js     # router.param('id'): a malformed :id is a 400 before any query
│   ├── utils/
│   │   └── pick.js           # Copies only the allowed body fields (id, createdAt, updatedAt are ignored)
│   ├── app.js                # Builds the Express app: express.json, /api/health, the routers, notFound, errorHandler
│   ├── server.js             # Connects to MongoDB (with retries), builds the indexes, then listens on 0.0.0.0
│   ├── config.js             # The only reader of process.env; one frozen, converted, checked config object
│   ├── seed.js               # Repeatable seed: 3 courses, 12 tasks, no duplicates on a second run
│   ├── Dockerfile            # node:26-alpine, npm ci --omit=dev, dependency files first, NODE_ENV=production, USER node
│   ├── .dockerignore         # Keeps node_modules, .env files and local files out of the image
│   ├── .env.example          # Variables for development without Docker
│   ├── package.json
│   └── package-lock.json
└── client/
    ├── src/
    │   ├── api/
    │   │   ├── request.js    # Wraps fetch: relative /api/ paths only, parses JSON, throws ApiError with the server's message
    │   │   ├── courses.js    # listCourses, getCourse, createCourse, updateCourse, deleteCourse
    │   │   └── tasks.js      # listTasks({ status, course, page, limit }), getTask, createTask, updateTask, deleteTask
    │   ├── components/       # TaskFilters, TaskItem, TaskForm, Pagination, CoursePanel, ErrorMessage
    │   ├── pages/            # TasksPage (/), CoursePage (/courses/:id), NotFoundPage (*)
    │   ├── App.jsx           # The routes
    │   ├── main.jsx          # <BrowserRouter><App /></BrowserRouter>
    │   ├── statuses.js       # todo / doing / done and their labels
    │   └── index.css
    ├── Dockerfile            # Multi-stage: node:26-alpine builds, nginx:1.30-alpine serves only dist + nginx.conf
    ├── .dockerignore         # Keeps node_modules, dist, .env files out of the build context
    ├── nginx.conf            # Serves the build (try_files -> index.html) and proxies /api/ to api:3000 with the prefix kept
    ├── vite.config.js        # Development proxy: /api -> http://localhost:3000
    ├── index.html
    └── package.json
```

### What the routers, middleware and configuration do

- **`app.js` / `server.js`.** `app.js` only *builds* the application: `express.json()`, the health route, `app.use('/api/courses', coursesRouter)`, `app.use('/api/tasks', tasksRouter)`, then `notFound` and `errorHandler`, last. `server.js` *starts* it: it connects to MongoDB (up to 10 attempts, 3 seconds apart), calls `init()` on both models so the unique index exists, and only then listens on `0.0.0.0` (reachable from the other containers). It also closes the server and the database connection on `SIGTERM`, which `docker compose stop` sends.
- **Routers.** One `express.Router` per resource, with relative paths (`'/'`, `'/:id'`). The routes contain no `try/catch`: they `throw` an `HttpError` or let a rejected promise propagate, and Express 5 passes it to the error handler. Fields are copied with `pick()`, so `id`, `_id`, `createdAt`, `updatedAt` and unknown fields are always ignored. Updates load the document, `set()` the allowed fields and call `save()`, which runs every schema validator.
- **Error handling.** `errorHandler` is the single place that builds an error response:

  | Situation | Status | Message |
  |---|---|---|
  | Our own `HttpError` | its status | its message (and details) |
  | Mongoose `ValidationError` | 400 | `Validation failed`, one `{ field, message }` per failed field |
  | Mongoose `CastError` / malformed `:id` | 400 | `Invalid id` |
  | Duplicate key (`code === 11000`) | 409 | `Duplicate value`, with the field and value |
  | Malformed JSON body | 400 | `Invalid JSON` |
  | Unknown URL (`notFound`) | 404 | `Cannot GET /api/...` |
  | Anything else | 500 | `Internal server error` (the full error and stack are only logged on the server) |

  If the response has already started (`res.headersSent`), the handler passes the error on to Express instead of trying to send JSON.

## API Overview

| Method and path | Behaviour | Success | Errors |
|---|---|---|---|
| `GET /api/courses` | All courses, sorted by code | 200 | |
| `GET /api/courses/:id` | One course | 200 | 400, 404 |
| `POST /api/courses` | Create a course | 201 + `Location` | 400, 409 |
| `PATCH /api/courses/:id` | Change `name` and/or `code` | 200 | 400, 404, 409 |
| `DELETE /api/courses/:id` | Delete a course | 204 | 400, 404, 409 while it has tasks |
| `GET /api/tasks` | List tasks: `status`, `course`, `page` (default 1), `limit` (default 10, max 50) | 200 | 400 |
| `GET /api/tasks/:id` | One task | 200 | 400, 404 |
| `POST /api/tasks` | Create a task | 201 + `Location` | 400, 404 (unknown course) |
| `PATCH /api/tasks/:id` | Change `title`, `status` and/or `dueDate` | 200 | 400, 404 |
| `DELETE /api/tasks/:id` | Delete a task | 204 | 400, 404 |
| `GET /api/health` | `{ status, database }`, used by the Compose health check | 200 | |

The task list answers `{ "items": [...], "page": 1, "limit": 10, "total": 12 }`, newest first, and the `course` of every task is the object `{ id, name, code }`. Every error has exactly the shape `{ "error": { "status", "message", "details": [ { "field", "message" } ] } }`.
## Testing Evidence

All commands were run in PowerShell in the project root against the running Compose stack (`docker compose up -d --build`), so every API request went **through nginx** on `http://localhost:8088`. The ids and the variables were read once:

```powershell
$base = "http://localhost:8088"; $api = "$base/api"
$courses = curl.exe -s "$api/courses" | ConvertFrom-Json
$web = ($courses | Where-Object code -eq "WEB101").id     # 6b2251c174c21e4ee41792b8
$db  = ($courses | Where-Object code -eq "DB201").id      # 6b2251c174c21e4ee41792b9
```

To keep the output short, the `Date`, `Content-Length`, `Connection` and `ETag` headers are left out of the responses below; everything else is copied from the terminal.

### 1. `docker compose ps`: only nginx publishes a port

```
PS> docker compose ps
NAME                    IMAGE                 COMMAND                  SERVICE   CREATED         STATUS                   PORTS
study-tracker-api-1     study-tracker-api     "docker-entrypoint.s…"   api       5 minutes ago   Up 5 minutes (healthy)   3000/tcp
study-tracker-mongo-1   mongo:8               "docker-entrypoint.s…"   mongo     5 minutes ago   Up 5 minutes (healthy)   27017/tcp
study-tracker-nginx-1   study-tracker-nginx   "/docker-entrypoint.…"   nginx     5 minutes ago   Up 5 minutes             0.0.0.0:8088->80/tcp, [::]:8088->80/tcp
```

Only `nginx` has a mapping to the host (`0.0.0.0:8088->80/tcp`). For `api` and `mongo` the column only shows the port the container listens on inside the Compose network (`3000/tcp`, `27017/tcp`); nothing on the host is connected to it.

The first start shows the order that `depends_on` with `condition: service_healthy` enforces (MongoDB healthy → API started and healthy → nginx started):

```
PS> docker compose up -d --build
 ✔ Image study-tracker-nginx       Built
 ✔ Image study-tracker-api         Built
 ✔ Network study-tracker_default   Created
 ✔ Volume study-tracker_mongo-data Created
 ✔ Container study-tracker-mongo-1 Healthy     5.9s
 ✔ Container study-tracker-api-1   Healthy    11.5s
 ✔ Container study-tracker-nginx-1 Started    11.6s
```

Seeding inside the container (the API reaches the database by its service name, and the log never prints the password), first on the empty database and then a second time:

```
PS> docker compose exec api node seed.js
Connected to MongoDB at mongo:27017/study-tracker
Courses: 3 inserted, 0 already there (3 in the database).
Tasks:   12 inserted, 0 already there (12 in the database).

PS> docker compose exec api node seed.js
Connected to MongoDB at mongo:27017/study-tracker
Courses: 0 inserted, 3 already there (3 in the database).
Tasks:   0 inserted, 12 already there (12 in the database).
```

### 2. Every error row of Section 3

Each response has the status line and the same JSON shape `{ "error": { "status", "message", "details" } }`.

**Malformed JSON in the body**

```
PS> '{"title": }' | curl.exe -s -i -X POST "$api/tasks" -H "Content-Type: application/json" --data-binary "@-"
HTTP/1.1 400 Bad Request
Server: nginx
Content-Type: application/json; charset=utf-8

{"error":{"status":400,"message":"Invalid JSON","details":[]}}
```

**Malformed id**

```
PS> curl.exe -s -i "$api/tasks/abc"
HTTP/1.1 400 Bad Request
Server: nginx
Content-Type: application/json; charset=utf-8

{"error":{"status":400,"message":"Invalid id","details":[{"field":"id","message":"\"abc\" is not a valid id"}]}}
```

**Unknown id** (well-formed, but no such document)

```
PS> curl.exe -s -i "$api/tasks/0123456789abcdef01234567"
HTTP/1.1 404 Not Found
Server: nginx
Content-Type: application/json; charset=utf-8

{"error":{"status":404,"message":"Task 0123456789abcdef01234567 not found","details":[]}}
```

**Validation failure** (both failed fields are listed)

```
PS> '{"name":"W"}' | curl.exe -s -i -X POST "$api/courses" -H "Content-Type: application/json" --data-binary "@-"
HTTP/1.1 400 Bad Request
Server: nginx
Content-Type: application/json; charset=utf-8

{"error":{"status":400,"message":"Validation failed","details":[{"field":"code","message":"code is required"},{"field":"name","message":"name must be at least 2 characters long"}]}}
```

The validators also run on update:

```
PS> '{"status":"later"}' | curl.exe -s -i -X PATCH "$api/tasks/$task" -H "Content-Type: application/json" --data-binary "@-"
HTTP/1.1 400 Bad Request
Server: nginx
Content-Type: application/json; charset=utf-8

{"error":{"status":400,"message":"Validation failed","details":[{"field":"status","message":"status must be one of: todo, doing, done"}]}}
```

**Duplicate course code** (`web101` is stored as `WEB101`, so it collides on the unique index; error code 11000)

```
PS> '{"name":"Web Again","code":"web101"}' | curl.exe -s -i -X POST "$api/courses" -H "Content-Type: application/json" --data-binary "@-"
HTTP/1.1 409 Conflict
Server: nginx
Content-Type: application/json; charset=utf-8

{"error":{"status":409,"message":"Duplicate value","details":[{"field":"code","message":"code \"WEB101\" already exists"}]}}
```

**Deleting a course that still has tasks**

```
PS> curl.exe -s -i -X DELETE "$api/courses/$web"
HTTP/1.1 409 Conflict
Server: nginx
Content-Type: application/json; charset=utf-8

{"error":{"status":409,"message":"Course WEB101 still has 6 task(s). Delete its tasks first.","details":[]}}
```

**Creating a task for a course that does not exist**

```
PS> '{"title":"Orphan","course":"0123456789abcdef01234567"}' | curl.exe -s -i -X POST "$api/tasks" -H "Content-Type: application/json" --data-binary "@-"
HTTP/1.1 404 Not Found
Server: nginx
Content-Type: application/json; charset=utf-8

{"error":{"status":404,"message":"Course 0123456789abcdef01234567 not found","details":[{"field":"course","message":"No course with this id exists"}]}}
```

**Unknown URL** (JSON from the not-found middleware, not Express's HTML page)

```
PS> curl.exe -s -i "$api/nothing"
HTTP/1.1 404 Not Found
Server: nginx
Content-Type: application/json; charset=utf-8

{"error":{"status":404,"message":"Cannot GET /api/nothing","details":[]}}
```

**Invalid query parameters** (every invalid parameter is listed in one answer)

```
PS> curl.exe -s -i "$api/tasks?status=later&limit=99"
HTTP/1.1 400 Bad Request
Server: nginx
Content-Type: application/json; charset=utf-8

{"error":{"status":400,"message":"Invalid query parameters","details":[{"field":"status","message":"status must be one of: todo, doing, done"},{"field":"limit","message":"limit must be a whole number between 1 and 50"}]}}
```

A 500 cannot be triggered from outside on purpose. Its mapping was tested during development with a temporary route that threw a plain `Error('secret library message at /app/x.js')`: the client received only `{"error":{"status":500,"message":"Internal server error","details":[]}}`, while the server log showed the full error with its stack.

### 3. Task listing

**Status filter**

```
PS> curl.exe -s "$api/tasks?status=doing"
{"items":[{"id":"6b2251c174c21e4ee41792c2","course":{"id":"6b2251c174c21e4ee41792b9","code":"DB201","name":"Database Management"},"title":"Write the indexing report","createdAt":"2026-12-16T08:54:25.042Z","dueDate":"2026-12-17T00:00:00.000Z","status":"doing","updatedAt":"2026-12-16T08:54:25.042Z"},{"id":"6b2251c174c21e4ee41792bd","course":{"id":"6b2251c174c21e4ee41792b8","code":"WEB101","name":"Web Programming"},"title":"Write the error handler","createdAt":"2026-12-16T08:54:25.035Z","dueDate":"2026-12-15T00:00:00.000Z","status":"doing","updatedAt":"2026-12-16T08:54:25.035Z"}],"page":1,"limit":10,"total":2}
```

**Course filter** (DB201)

```
PS> curl.exe -s "$api/tasks?course=$db"
{"items":[{"id":"6b2251c174c21e4ee41792c3","course":{"id":"6b2251c174c21e4ee41792b9","code":"DB201","name":"Database Management"},"title":"Revise transactions for the final","createdAt":"2026-12-16T08:54:25.043Z","dueDate":"2027-01-10T00:00:00.000Z","status":"todo","updatedAt":"2026-12-16T08:54:25.043Z"},{"id":"6b2251c174c21e4ee41792c2","course":{"id":"6b2251c174c21e4ee41792b9","code":"DB201","name":"Database Management"},"title":"Write the indexing report","createdAt":"2026-12-16T08:54:25.042Z","dueDate":"2026-12-17T00:00:00.000Z","status":"doing","updatedAt":"2026-12-16T08:54:25.042Z"},{"id":"6b2251c174c21e4ee41792c1","course":{"id":"6b2251c174c21e4ee41792b9","code":"DB201","name":"Database Management"},"title":"Normalise the term project schema","createdAt":"2026-12-16T08:54:25.041Z","dueDate":"2026-12-05T00:00:00.000Z","status":"done","updatedAt":"2026-12-16T08:54:25.041Z"}],"page":1,"limit":10,"total":3}
```

**Page two with `limit=2`** (tasks 3 and 4 of the 12, newest first)

```
PS> curl.exe -s "$api/tasks?limit=2&page=2"
{"items":[{"id":"6b2251c174c21e4ee41792c4","course":{"id":"6b2251c174c21e4ee41792ba","code":"OS301","name":"Operating Systems"},"title":"Finish the syscall lab","createdAt":"2026-12-16T08:54:25.044Z","dueDate":"2026-12-09T00:00:00.000Z","status":"done","updatedAt":"2026-12-16T08:54:25.044Z"},{"id":"6b2251c174c21e4ee41792c3","course":{"id":"6b2251c174c21e4ee41792b9","code":"DB201","name":"Database Management"},"title":"Revise transactions for the final","createdAt":"2026-12-16T08:54:25.043Z","dueDate":"2027-01-10T00:00:00.000Z","status":"todo","updatedAt":"2026-12-16T08:54:25.043Z"}],"page":2,"limit":2,"total":12}
```

In every answer `course` is the object `{ id, code, name }` (from `populate`), and `total` counts all matching tasks, not only the ones on the page.

### 4. Persistence

```
PS> $body = [ordered]@{ title = "Persistence check"; course = $web } | ConvertTo-Json -Compress
PS> $body | curl.exe -s -i -X POST "$api/tasks" -H "Content-Type: application/json" --data-binary "@-"
HTTP/1.1 201 Created
Server: nginx
Location: /api/tasks/6b2252f936448ed584204be8
Content-Type: application/json; charset=utf-8

{"id":"6b2252f936448ed584204be8","title":"Persistence check","course":{"id":"6b2251c174c21e4ee41792b8","code":"WEB101","name":"Web Programming"},"status":"todo","dueDate":null,"createdAt":"2026-12-16T08:59:37.776Z","updatedAt":"2026-12-16T08:59:37.776Z"}

PS> docker compose down
 Container study-tracker-nginx-1 Removed
 Container study-tracker-api-1 Removed
 Container study-tracker-mongo-1 Removed
 Network study-tracker_default Removed

PS> docker compose up -d --wait
 Container study-tracker-mongo-1 Healthy
 Container study-tracker-api-1 Healthy
 Container study-tracker-nginx-1 Healthy

PS> (curl.exe -s "$api/tasks?limit=1" | ConvertFrom-Json).items | Select-Object title, status, createdAt | Format-List
title     : Persistence check
status    : todo
createdAt : 2026-12-16T08:59:37.776Z

PS> docker volume ls --filter name=study-tracker
DRIVER    VOLUME NAME
local     study-tracker_mongo-data
```

The containers and the network were removed and created again, but the task is still there with the same `createdAt`, because MongoDB's data lives in the named volume `study-tracker_mongo-data`, which `docker compose down` does not touch. **`docker compose down -v` would also have removed that volume, so the database (all courses and tasks, and the root user) would have been deleted, and the next `up` would start with an empty MongoDB.**

### 5. Refreshing the browser on `/courses/<id>` in the Compose stack

I opened `http://localhost:8088`, clicked the course **DB201**, and pressed F5 on `http://localhost:8088/courses/6b2251c174c21e4ee41792b9`. The page loaded again and showed "DB201: Database Management" with its three tasks ("Page 1 of 1 (3 tasks)"). nginx has no file at that path, so `try_files $uri $uri/ /index.html` answered with `index.html`, React Router read `/courses/:id` from the address and the page loaded the course through `/api`. The same with curl:

```
PS> curl.exe -s -i "$base/courses/abc"
HTTP/1.1 200 OK
Server: nginx
Content-Type: text/html

<!doctype html>
<html lang="en">
  <head>
    ...
    <title>Study Tracker</title>
```

In development, Vite does the same for unknown paths, so a refresh on `http://localhost:5173/courses/<id>` works as well.

### 6. A deliberate failure: the API is stopped

```
PS> docker compose stop api
 Container study-tracker-api-1 Stopping
 Container study-tracker-api-1 Stopped

PS> curl.exe -s -i "$api/tasks"
HTTP/1.1 503 Service Temporarily Unavailable
Server: nginx
Content-Type: application/json

{"error":{"status":503,"message":"The API is not available. Please try again later.","details":[]}}

PS> curl.exe -s -o NUL -w "%{http_code} %{content_type}" "$base/courses/$web"
200 text/html

PS> docker compose start api
PS> docker compose up -d --wait
 Container study-tracker-api-1 Healthy
PS> curl.exe -s "$api/health"
{"status":"ok","database":"connected"}
```

**503 Service Unavailable.** nginx itself is still running, so the request reaches it, but the `api` container is stopped: Docker's DNS no longer resolves the name `api` and nothing can answer on port 3000. nginx cannot get a response from the upstream, which it treats as a **502 Bad Gateway**. My `nginx.conf` sends 502/503/504 from the API location to the named location `@api_unavailable`, which answers `503` with a JSON body in the API's own error shape, so even this failure is JSON and the client shows the message instead of trying to parse an HTML page. The client page itself is still served (`200 text/html`), because the static files do not need the API. After `docker compose start api` the next request works again without restarting nginx, because nginx looks the name up again for every request (`resolver 127.0.0.11` with a variable in `proxy_pass`).

### 7. MongoDB requires authentication

```
PS> docker compose exec -T mongo mongosh study-tracker --quiet --eval "db.tasks.countDocuments()"
MongoServerError: Command aggregate requires authentication

PS> docker compose exec -T mongo sh -c "mongosh -u `$MONGO_INITDB_ROOT_USERNAME -p `$MONGO_INITDB_ROOT_PASSWORD --authenticationDatabase admin study-tracker --quiet --eval 'db.tasks.countDocuments()'"
13
```

Without credentials MongoDB refuses the command. With the root user it answers `13` (the 12 seeded tasks and "Persistence check"). The username and password are read inside the container from the variables that Compose set from the root `.env`, so the password never appears in the command, in the terminal or in this README.

### Images and secrets

```
PS> docker compose exec -T api ls -a /app
.  ..  app.js  config.js  middleware  models  node_modules  package-lock.json  package.json  routes  seed.js  server.js  utils

PS> docker compose exec -T nginx ls -a /usr/share/nginx/html
.  ..  assets  favicon.svg  index.html

PS> docker compose exec -T api id
uid=1000(node) gid=1000(node) groups=1000(node)

PS> git ls-files | Select-String "env"
.env.example
server/.env.example

PS> docker image ls --filter reference=study-tracker-*
IMAGE                        ID             DISK USAGE   CONTENT SIZE
study-tracker-api:latest     cee11d735295        275MB         66.3MB
study-tracker-nginx:latest   ba5fc0140b11        102MB         28.6MB
```

- No `.env` in either image. The API image contains only the server's source and its production dependencies; the nginx image contains only the build (the default `index.html` and `50x.html` of the nginx image are removed).
- The API runs as the unprivileged `node` user, not as root.
- Only the two `.env.example` files are tracked by Git.
- Without any variable the API image refuses to start, which shows that no `.env` was copied into it:

```
PS> docker run --rm study-tracker-api
Missing required environment variable(s): MONGODB_URI.
```

- Layer caching: both Dockerfiles copy `package.json` and `package-lock.json` before the source. When `docker compose up -d --build` built the client a second time, nothing had changed in its dependencies, so Docker reused the dependency layers instead of running `npm ci` again:

```
 => CACHED [nginx build 3/6] COPY package.json package-lock.json ./
 => CACHED [nginx build 4/6] RUN npm ci
 => CACHED [nginx build 5/6] COPY . .
 => CACHED [nginx build 6/6] RUN npm run build
```

- The first standalone run of the API image showed that it connects first and only then listens, and that `docker stop` (SIGTERM) shuts it down cleanly:

```
PS> docker logs api-test
Connected to MongoDB at host.docker.internal:27018/study-tracker
API listening on http://0.0.0.0:3000 (production)
SIGTERM received, shutting down
```