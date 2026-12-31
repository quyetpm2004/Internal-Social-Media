#!/bin/sh
set -e

echo "Running database migrations..."
npx prisma migrate deploy

echo "Seeding database..."
SEED_ONLY_WHEN_EMPTY=true npx prisma db seed

echo "Starting server..."
exec "$@"
