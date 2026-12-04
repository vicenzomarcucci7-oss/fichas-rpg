#!/bin/sh
# Prepara o banco e inicia o site e o processador de livros.
set -e
mkdir -p /data/storage
# Segredo das sessões: gerado uma vez e guardado no volume de dados.
if [ -z "$SESSION_SECRET" ]; then
  if [ ! -f /data/session-secret ]; then
    node -e "console.log(require('crypto').randomBytes(32).toString('hex'))" > /data/session-secret
  fi
  SESSION_SECRET=$(cat /data/session-secret)
  export SESSION_SECRET
fi
echo "Aplicando migrações do banco..."
npx prisma migrate deploy
npm run db:seed
echo "Pronto! Abra http://localhost:3000 no navegador."
exec npm run start:all
