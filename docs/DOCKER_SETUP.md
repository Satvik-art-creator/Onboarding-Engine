# ═══════════════════════════════════════════════════════
# FILE 1: Dockerfile.backend
# Location: /onboarding-engine/Dockerfile.backend
# ═══════════════════════════════════════════════════════

FROM node:20.11.0-alpine

WORKDIR /app

# Copy package files first (layer caching)
COPY backend/package*.json ./

# Install production dependencies only
RUN npm ci --only=production

# Copy backend source
COPY backend/ .

# Expose backend port
EXPOSE 5000

# Start server
CMD ["node", "server.js"]


# ═══════════════════════════════════════════════════════
# FILE 2: Dockerfile.frontend
# Location: /onboarding-engine/Dockerfile.frontend
# ═══════════════════════════════════════════════════════

FROM node:20.11.0-alpine AS builder

WORKDIR /app

COPY frontend/package*.json ./
RUN npm ci

COPY frontend/ .

# Build the React app
RUN npm run build

# Serve with nginx
FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html

# nginx config to handle React Router (SPA routing)
RUN echo 'server { \
  listen 80; \
  location / { \
    root /usr/share/nginx/html; \
    index index.html; \
    try_files $uri $uri/ /index.html; \
  } \
}' > /etc/nginx/conf.d/default.conf

EXPOSE 80


# ═══════════════════════════════════════════════════════
# FILE 3: docker-compose.yml
# Location: /onboarding-engine/docker-compose.yml
# ═══════════════════════════════════════════════════════

version: '3.8'

services:

  mongo:
    image: mongo:7.0
    container_name: onboarding-mongo
    ports:
      - "27017:27017"
    volumes:
      - mongo_data:/data/db
    healthcheck:
      test: ["CMD", "mongosh", "--eval", "db.adminCommand('ping')"]
      interval: 10s
      timeout: 5s
      retries: 5

  backend:
    build:
      context: .
      dockerfile: Dockerfile.backend
    container_name: onboarding-backend
    ports:
      - "5000:5000"
    depends_on:
      mongo:
        condition: service_healthy
    environment:
      PORT: 5000
      NODE_ENV: production
      MONGODB_URI: mongodb://mongo:27017/onboarding-engine
      DB_NAME: onboarding-engine
      SEED_ON_STARTUP: "true"
      LLM_PROVIDER: ${LLM_PROVIDER}
      OPENAI_API_KEY: ${OPENAI_API_KEY}
      OPENAI_MODEL: ${OPENAI_MODEL:-gpt-4o}
      GROQ_API_KEY: ${GROQ_API_KEY}
      GROQ_MODEL: ${GROQ_MODEL:-llama-3.3-70b-versatile}
      CORS_ORIGIN: http://localhost:80
    healthcheck:
      test: ["CMD", "wget", "--quiet", "--tries=1",
             "--spider", "http://localhost:5000/api/health"]
      interval: 15s
      timeout: 5s
      retries: 5

  frontend:
    build:
      context: .
      dockerfile: Dockerfile.frontend
      args:
        VITE_API_BASE_URL: http://localhost:5000
    container_name: onboarding-frontend
    ports:
      - "80:80"
    depends_on:
      backend:
        condition: service_healthy

volumes:
  mongo_data:


# ═══════════════════════════════════════════════════════
# FILE 4: .env.example
# Location: /onboarding-engine/.env.example
# Judges copy this to .env and fill in their API key
# ═══════════════════════════════════════════════════════

# Copy this file to .env and fill in your API key

# Choose ONE provider:
LLM_PROVIDER=groq

# Groq (free): get key at console.groq.com
GROQ_API_KEY=your-groq-api-key-here
GROQ_MODEL=llama-3.3-70b-versatile


# ═══════════════════════════════════════════════════════
# FILE 5: .dockerignore
# Location: /onboarding-engine/.dockerignore
# ═══════════════════════════════════════════════════════

node_modules
.env
.git
.gitignore
*.md
frontend/node_modules
backend/node_modules
