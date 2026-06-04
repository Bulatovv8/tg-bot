FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install --omit=dev

COPY . .

# Run migrations then start the app
CMD ["sh", "-c", "node src/db/migrate.js && node src/index.js"]
