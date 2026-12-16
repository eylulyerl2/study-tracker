# The client image: build the React app with Node, then serve only the result with nginx.
# Build from the client folder: docker build -t study-tracker-nginx ./client

# Stage 1: build. Dependency files first, so npm ci is cached until they change.
FROM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stage 2: serve. Only the built files and the nginx configuration end up in the final image;
# Node, node_modules and the source code stay behind in the build stage.
FROM nginx:1.30-alpine
# Remove the default pages of the nginx image (index.html, 50x.html), so only our build is served.
RUN rm -rf /usr/share/nginx/html/*
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80