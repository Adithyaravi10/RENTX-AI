FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG VITE_API_URL=http://localhost:15000
ARG VITE_SOCKET_URL=http://localhost:15000
ARG VITE_AI_URL=http://localhost:8000
ARG VITE_GOOGLE_MAPS_KEY=
ENV VITE_API_URL=$VITE_API_URL \
    VITE_SOCKET_URL=$VITE_SOCKET_URL \
    VITE_AI_URL=$VITE_AI_URL \
    VITE_GOOGLE_MAPS_KEY=$VITE_GOOGLE_MAPS_KEY
RUN npm run build

FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000
COPY --from=build /app/serve-spa.mjs ./serve-spa.mjs
COPY --from=build /app/dist ./dist
EXPOSE 3000
CMD ["node", "serve-spa.mjs"]
