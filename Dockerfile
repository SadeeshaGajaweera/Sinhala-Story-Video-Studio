# Base image with Node.js and FFmpeg
FROM node:20-alpine

# Install FFmpeg
RUN apk add --no-cache ffmpeg

WORKDIR /app

# Copy root package files
COPY package*.json ./

# Copy client package files
COPY client/package*.json ./client/

# Install dependencies
RUN npm ci && npm --prefix client ci

# Copy all source code
COPY . .

# Build Vite React client
RUN npm --prefix client run build

# Expose default port
EXPOSE 3000

# Environment variables
ENV PORT=3000
ENV NODE_ENV=production

# Start Express server (serves API and built React client)
CMD ["node", "server/index.js"]
