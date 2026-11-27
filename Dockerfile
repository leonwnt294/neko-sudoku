FROM node:22-alpine

WORKDIR /app

COPY package.json server.js ./
COPY index.html style.css sudoku.js audio.js fx.js game.js manifest.json sw.js icon.svg ./

ENV NODE_ENV=production
EXPOSE 8080

CMD ["node", "server.js"]
