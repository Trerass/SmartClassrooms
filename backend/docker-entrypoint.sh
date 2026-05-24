#!/bin/sh
set -e

pnpm exec prisma db push
pnpm prisma:seed
pnpm start
