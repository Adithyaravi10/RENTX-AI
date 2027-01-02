FROM node:20-alpine
RUN apk add --no-cache openssl
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx prisma generate
EXPOSE 5000
ENV DATABASE_URL=file:/app/dev.db
CMD ["sh", "-c", "npx prisma db push && node prisma/seed.js && node index.js"]
