#!/bin/bash
# Deploy + alias automático para soufanatico.vercel.app
DEPLOY_URL=$(npx vercel --prod --yes 2>&1 | grep -oP '"url":\s*"\K[^"]+' | head -1)
if [ -n "$DEPLOY_URL" ]; then
  DEPLOY_HOST=$(echo "$DEPLOY_URL" | sed 's|https://||')
  npx vercel alias set "$DEPLOY_HOST" soufanatico.vercel.app
  echo "Deploy + alias feito: https://soufanatico.vercel.app"
else
  echo "Erro no deploy"
fi
