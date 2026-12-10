# Skenetic CallFlow — Multi-Tenant Telecalling CRM SaaS

**Tagline:** Manage Calls. Track Follow-ups. Convert More Leads.  
**Owner:** Skenetic Digital

## Architecture
- **Frontend:** React 18, Vite, TypeScript, Tailwind CSS, React Router, Recharts, Lucide React
- **Backend:** Node.js, Express, TypeScript, REST API, Socket.IO, Zod, Helmet, Rate Limiting
- **Database:** MongoDB + Mongoose (23 multi-tenant isolated collections)
- **Exports:** Excel (`.xlsx`), CSV (`.csv`), PDF (`pdfkit`)
- **Payments:** Razorpay backend signature & webhook verification
- **Deployment:** Linux VPS + Nginx + PM2 + SSL (Certbot)

## Quick Start (Local Development)

### 1. Environment Variables
Copy `.env.example` to `backend/.env` and configure `MONGODB_URI`, `JWT_ACCESS_SECRET`, and `JWT_REFRESH_SECRET`.

### 2. Backend Setup
```bash
cd backend
npm install
npm run seed   # Seeds Super Admin, Skenetic Digital company, Manager, Telecaller, Plans & Sample Leads
npm run dev    # Starts API on http://localhost:5000
```

### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev    # Starts UI on http://localhost:5173
```

### Seeded Accounts
| Role | Email | Password |
| :--- | :--- | :--- |
| **Super Admin** | `superadmin@skeneticdigital.com` | `SuperAdmin@123` |
| **Company Admin** | `admin@skeneticdigital.com` | `Password@123` |
| **Manager** | `manager@skeneticdigital.com` | `Password@123` |
| **Telecaller** | `telecaller@skeneticdigital.com` | `Password@123` |

## Production Deployment (Linux VPS)
1. Build backend (`cd backend && npm run build`) and frontend (`cd frontend && npm run build`).
2. Start backend with PM2: `pm2 start deploy/ecosystem.config.cjs && pm2 save`.
3. Copy `deploy/nginx.conf` to `/etc/nginx/sites-available/callflow`, enable it, and run `sudo certbot --nginx -d callflow.skeneticdigital.com`.
4. Verify health at `GET /api/health`.
5. Schedule daily MongoDB backups via `mongodump --uri="$MONGODB_URI" --archive=/var/backups/callflow-$(date +%F).gz --gzip`.
