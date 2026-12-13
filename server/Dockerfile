FROM node:20-alpine
WORKDIR /app

COPY server/package.json ./server/
RUN cd server && npm install --omit=dev

COPY index.html styles.css ./
COPY js ./js
COPY server/server.js ./server/

ENV PORT=3000
ENV MATLAP_STATIC_DIR=/app
ENV MATLAP_DATA_DIR=/app/data

EXPOSE 3000
VOLUME ["/app/data"]

CMD ["node", "server/server.js"]
