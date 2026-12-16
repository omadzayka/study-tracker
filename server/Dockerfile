# Pinned LTS Node image (Node.js 26 "Lithium" is the current LTS line).
FROM node:26-alpine

ENV NODE_ENV=production
WORKDIR /app

# Dependency files first: this layer (and npm ci) is cached until they change.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Then the source. .dockerignore keeps node_modules and .env out.
COPY --chown=node:node . .

# The official image ships a non-root `node` user.
USER node

EXPOSE 3000

# Configuration comes from the environment (Compose), never from a .env file in the image.
CMD ["node", "server.js"]
