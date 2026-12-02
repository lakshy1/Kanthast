#!/bin/bash
# throwaway School stack: mongod :27099, API :4111, web :5274. No mail, no real DB.
~/.cache/mongodb-binaries/mongod-arm64-darwin-8.2.6 --dbpath /private/tmp/claude-501/-Users-lakshya-Projects/6b2a348a-d5f8-404b-8a4d-e9967e4a6e29/scratchpad/mongo --port 27099 --bind_ip 127.0.0.1 --quiet > /private/tmp/claude-501/-Users-lakshya-Projects/6b2a348a-d5f8-404b-8a4d-e9967e4a6e29/scratchpad/mongo.log 2>&1 &
sleep 2
cd /Users/lakshya/Projects/09-Kanthast/School/Backend
PORT=4111 MONGODB_URL=mongodb://127.0.0.1:27099 MONGODB_DB=kanthast_demo BREVO_API_KEY= MAIL_USER= MAIL_PASS= RESEND= RAZORPAY_KEY= RAZORPAY_SECRET= CORS_ORIGINS=http://localhost:5274 CLIENT_URL=http://localhost:5274 FRONTEND_URL=http://localhost:5274 node server.js > /private/tmp/claude-501/-Users-lakshya-Projects/6b2a348a-d5f8-404b-8a4d-e9967e4a6e29/scratchpad/api.log 2>&1 &
cd ../Frontend
VITE_DEV_PROXY_TARGET=http://localhost:4111 npx vite --port 5274 --strictPort > /private/tmp/claude-501/-Users-lakshya-Projects/6b2a348a-d5f8-404b-8a4d-e9967e4a6e29/scratchpad/web.log 2>&1 &
wait
