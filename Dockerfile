# Usa o Chromium do Debian (via apt) em vez do baixado pelo Puppeteer —
# mais confiável em containers e evita baixar ~300MB no build.
FROM node:20-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    chromium \
    fonts-liberation \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium \
    NODE_ENV=production

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY prisma ./prisma
RUN npx prisma generate

COPY src ./src

EXPOSE 3333

# Roda as migrations pendentes e sobe a API. `migrate deploy` (ao contrário
# de `migrate dev`) não precisa de shadow database — seguro para produção.
CMD ["sh", "-c", "npx prisma migrate deploy && node src/server.js"]
