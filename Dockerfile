# docker build -t stick-clash . && docker run -p 8080:8080 stick-clash
FROM node:20-alpine
WORKDIR /app
COPY . .
RUN node tools/build.mjs
ENV PORT=8080
EXPOSE 8080
CMD ["node", "server/server.js"]
