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