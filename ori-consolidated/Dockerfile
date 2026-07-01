FROM node:22-bookworm

WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    python3 \
    python3-venv \
    python3-pip \
    tesseract-ocr \
    libgl1 \
    libglib2.0-0 \
  && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm ci

COPY services/ocr-api/requirements.txt ./services/ocr-api/requirements.txt
RUN python3 -m venv /opt/venv \
  && /opt/venv/bin/pip install --upgrade pip \
  && /opt/venv/bin/pip install --no-cache-dir -r ./services/ocr-api/requirements.txt

ENV PATH="/opt/venv/bin:${PATH}"
ENV OCR_INTERNAL_URL="http://127.0.0.1:8000"
ENV NEXT_PUBLIC_OCR_API_URL="http://127.0.0.1:8000"
ENV PORT="3000"

COPY . .
RUN npm run build

EXPOSE 3000
CMD ["bash", "scripts/start-all.sh"]
