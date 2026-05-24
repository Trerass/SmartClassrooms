#!/bin/sh
set -e

# If SKIP_PRISMA is set to "true" skip running prisma db push and seed at runtime.
if [ "$SKIP_PRISMA" != "true" ]; then
	pnpm exec prisma db push
	pnpm run prisma:seed
fi

pnpm start
