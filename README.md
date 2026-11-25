# SubSale.Pro

SMM/service campaign management starter built with React + Vite, Express, MongoDB and Vercel serverless functions.

## Important deployment architecture

- Local development: MongoDB Community Server on your Windows computer.
- Public deployment on Vercel: use MongoDB Atlas (or another publicly reachable MongoDB service). Vercel cannot connect to `mongodb://127.0.0.1` on your PC.
- GitHub stores source code; Vercel deploys the frontend and `/api` serverless function.
- VietQR displays a transfer QR. It does **not** itself confirm that money arrived. Automatic wallet credit requires a payment provider webhook configured with a secret. This project includes a SePay webhook endpoint, but you must register and configure SePay and verify its current webhook format/security settings before accepting real deposits.

## 1. Requirements

Install Node.js LTS, Git, MongoDB Community Server and VS Code.

## 2. Local setup (Windows CMD)

```cmd
cd /d E:\SubSale.Pro
copy .env.example .env
npm install
```

Edit `.env`:
- `MONGODB_URI=mongodb://127.0.0.1:27017/subsale_pro`
- Set a long random `JWT_SECRET`.
- Set a unique strong `ADMIN_PASSWORD`.
- Confirm `BANK_ACCOUNT_NAME` exactly matches the bank account.

Start MongoDB service (if installed as a Windows service, it may already be running), then:

```cmd
npm run dev
```

Frontend: http://localhost:5173
API health: http://localhost:5000/api/health

The first admin account is created from `ADMIN_USERNAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` on API startup. Do not expose these values in GitHub.

## 3. Add catalogue

Sign in as the bootstrap admin. Use the Admin area to add a platform, then a category, then a package. Members can then see those packages in the order form.

## 4. VietQR and SePay

- The app generates a VietQR image with the chosen amount and transfer description.
- Minimum deposit is `MIN_DEPOSIT` (default 50000 VND).
- The transfer description contains username, amount and unique transaction reference.
- For real automatic confirmation, create a SePay account, connect/verify the receiving bank account, configure its incoming transaction webhook to `https://YOUR-DOMAIN.vercel.app/api/webhooks/sepay`, and set the secret/API key in Vercel Environment Variables as `SEPAY_API_KEY`.
- Check SePay's current official docs and dashboard for the exact header, event fields, retry behavior and signing requirements before going live. The included handler accepts common `Apikey` / `x-sepay-api-key` header forms and common transaction fields; adapt it to the exact payload your SePay account sends. Test with a small transfer first.
- Never credit a wallet from a screenshot or a client-side success page.

## 5. GitHub and Vercel

1. Create a private GitHub repository and push this project.
2. Import the repository in Vercel.
3. Framework preset: Vite. Root directory: `./`.
4. Add Vercel environment variables:
   - `MONGODB_URI` = MongoDB Atlas connection string (not local localhost)
   - `JWT_SECRET` = long random secret
   - `ADMIN_USERNAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`
   - `CLIENT_URL` = your Vercel URL (for example `https://your-project.vercel.app`)
   - `BANK_ID=VCB`, `BANK_ACCOUNT=9964911351`, `BANK_ACCOUNT_NAME=DINH SY HUY HOANG`
   - `MIN_DEPOSIT=50000`
   - `SEPAY_API_KEY` after SePay setup
5. Deploy. Redeploy after changing environment variables.

## 6. Security and production checklist

- Use MongoDB Atlas with network access restricted as much as possible; do not publish database credentials.
- Use a unique strong admin password and JWT secret.
- Enable HTTPS and configure CORS to the exact production domain.
- Verify SePay webhook authentication and event schema against official docs before real payments.
- Use MongoDB replica set/transactions for multi-document payment operations; Atlas supports this. A standalone local MongoDB may not support transactions. The webhook handler uses a transaction; for local webhook testing use a replica-set MongoDB or configure a local single-node replica set.
- Add provider integration only after reviewing provider legitimacy, platform terms and customer consent. Do not use automation to spam comments, fabricate reviews, or generate fake engagement.
- Refunds and cancellations must be reviewed against the actual fulfillment status and provider policy.
- Before public launch, add password reset, email verification, CSRF strategy if using cookies, stricter validation, admin 2FA, backup/restore, monitoring, and full payment/order concurrency tests.

## Current scope

Includes registration/login, member/admin roles, editable platform/category/package catalogue, order creation, wallet, dynamic VietQR deposit requests, SePay webhook starter, order status administration, user status/role management, and audit logs.

This is a starter implementation, not a certified payment integration or a guarantee of production readiness. Run the production checklist and test in a private environment before accepting customer funds.
