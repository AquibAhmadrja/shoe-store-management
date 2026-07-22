FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .
COPY ../prisma ./prisma

RUN npx prisma generate
RUN npm run build

EXPOSE 4000
CMD ["node", "dist/index.js"]
