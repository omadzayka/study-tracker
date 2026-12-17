# ---- Stage 1: build the React app ----
FROM node:26-alpine AS build
WORKDIR /app

# Dependency files first for layer caching.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# ---- Stage 2: serve the static files with nginx ----
# Only the built files and nginx.conf end up in the final image:
# no Node.js, no node_modules, no source code.
FROM nginx:1.30-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80