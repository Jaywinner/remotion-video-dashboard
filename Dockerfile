FROM node:20-bookworm-slim

# Install FFmpeg, full Chromium/Puppeteer shared libraries, and fonts for Remotion rendering
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    libnss3 \
    libnspr4 \
    libdbus-1-3 \
    libatk1.0-0 \
    libatk-bridge2.0-0 \
    libcups2 \
    libdrm2 \
    libxkbcommon0 \
    libxcomposite1 \
    libxdamage1 \
    libxfixes3 \
    libxrandr2 \
    libgbm1 \
    libpango-1.0-0 \
    libcairo2 \
    libasound2 \
    libxss1 \
    libxshmfence1 \
    libx11-6 \
    libx11-xcb1 \
    libxcb1 \
    libxext6 \
    libxtst6 \
    libglib2.0-0 \
    libexpat1 \
    fonts-liberation \
    fonts-noto-color-emoji \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json ./
RUN npm install --no-audit --no-fund

COPY . .

# Build frontend Vite bundle & pre-bake Chromium + Remotion bundle during Docker build
RUN npm run build && node prebundle.js

ENV PORT=10000
ENV DASHBOARD_PORT=10000
ENV RENDER=true
ENV NODE_OPTIONS="--max-old-space-size=384"

EXPOSE 10000

CMD ["node", "server.js"]
