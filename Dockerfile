FROM node:20-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    python3-pip \
    ffmpeg \
    ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev || true

COPY . .

RUN mkdir -p data media_library/videos media_library/course_videos media_library/speaking_videos media_library/subtitles audio books real_mocks \
  && chmod -R 777 data media_library audio books real_mocks

ENV NODE_ENV=production
ENV PORT=7860

EXPOSE 7860

CMD ["node", "server.mjs"]
