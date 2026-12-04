# Imagem do Fichas RPG: site + processador de livros, com OCR (Tesseract) incluído.
FROM node:22-bookworm-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates tesseract-ocr tesseract-ocr-por tesseract-ocr-eng poppler-utils \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY . .
RUN npm ci && npm run build && sed -i 's/\r$//' docker/entrypoint.sh && chmod +x docker/entrypoint.sh

ENV NODE_ENV=production \
    STORAGE_DIR=/data/storage \
    TESSERACT_BIN=tesseract \
    PDFTOPPM_BIN=pdftoppm \
    OCR_LANG=por+eng
EXPOSE 3000
CMD ["sh", "docker/entrypoint.sh"]
