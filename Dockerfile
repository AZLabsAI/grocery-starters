FROM node:22-alpine
WORKDIR /app
COPY --chown=node:node package.json server.mjs LICENSE ./
COPY --chown=node:node public/ public/
COPY --chown=node:node server/ server/
COPY --chown=node:node cli/ cli/
ENV HOST=0.0.0.0 PORT=3000
USER node
EXPOSE 3000
ENTRYPOINT ["node", "server.mjs"]
CMD ["price-comparison"]
