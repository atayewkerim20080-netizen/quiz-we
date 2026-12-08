FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY . .

ENV PORT=3000
ENV DATA_FILE=/app/data/tests.json

EXPOSE 3000

CMD ["npm", "start"]
