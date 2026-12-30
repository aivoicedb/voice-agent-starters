FROM node:22-slim

ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY index.mjs server.mjs bridge.mjs voices.mjs ./

USER node
EXPOSE 8080
CMD ["node", "index.mjs"]
