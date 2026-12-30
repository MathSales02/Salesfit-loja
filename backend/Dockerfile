# Etapa 1: compila o TypeScript.
FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY tsconfig*.json ./
COPY src ./src
RUN npm run build

# Etapa 2: leva só o necessário para rodar.
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
COPY migrations ./migrations
USER node
EXPOSE 3333
# Prepara o banco e depois inicia a API.
CMD ["sh", "-c", "node dist/db/setup.js && exec node dist/server.js"]
