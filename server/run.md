Check status:
pm2 status

View live logs:
pm2 logs izon-api

Restart after editing .env or updating server/ files:
cd ~/izonhotspot/server
pm2 restart izon-api --update-env

Stop / Start:
pm2 stop izon-api
pm2 start izon-api

Quick Health Check
bash
curl https://vmi2848672.contaboserver.net/izon/health