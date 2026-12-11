# Deploying online (Render)

1. Push the project to GitHub (already done).
2. On https://render.com choose **New + > Blueprint**, pick this repository. Render reads `render.yaml`.
3. Enter `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `STORE_NAME` when asked. `JWT_SECRET` is generated automatically.
4. After the build finishes, open the `.onrender.com` link.

## Important: database storage
The store uses a SQLite file. On Render's free plan the disk is erased on every deploy and restart, so orders and users would be lost. For a real shop either:
- add a **persistent disk** (paid plan) mounted at `/var/data` and set `DB_PATH=/var/data/store.db`, or
- move to a hosted database (PostgreSQL) later.

For a university demo the free plan is fine: the sample products are re-created automatically on start.

## Production checklist
- `NODE_ENV=production` (set in `render.yaml`): enables secure cookies and refuses the default secret.
- Use real payment account details in `PAY_JAZZCASH`, `PAY_EASYPAISA`, `PAY_BANK`, or set a method to `off`.
- Change the admin password after first login.
