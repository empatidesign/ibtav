#!/bin/sh
# cron: 0 3 * * * /var/www/ibtav/deploy/backup.sh
D=/var/backups/ibtav/$(date +%F); mkdir -p "$D"
sqlite3 /var/www/ibtav/backend/data/ibtav.sqlite ".backup $D/ibtav.sqlite"
tar czf "$D/uploads.tgz" -C /var/www/ibtav/backend uploads
find /var/backups/ibtav -maxdepth 1 -mtime +30 -exec rm -rf {} +
