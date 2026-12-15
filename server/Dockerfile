# The API image. Build from the server folder: docker build -t study-tracker-api ./server

# A pinned LTS line (Node.js 26, Active LTS since October 2026) on the small Alpine base.
FROM node:26-alpine

# Production mode for Node and npm; the server reads it through config.js.
ENV NODE_ENV=production

WORKDIR /app

# Dependency files first: this layer (and the npm ci below) is reused from the cache
# as long as package.json and package-lock.json do not change, even when the source does.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Then the source. .dockerignore keeps node_modules, .env files and other local files out.
COPY . .

# Run as the unprivileged "node" user that the official image provides, not as root.
USER node

EXPOSE 3000

# No --env-file: in Compose the variables come from the environment of the container.
CMD ["node", "server.js"]