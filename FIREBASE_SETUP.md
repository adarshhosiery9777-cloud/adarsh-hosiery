# Connecting Adarsh Hosiery to Firebase (Production Setup)

Right now, the webapp runs in **Demo Preview mode** (`VITE_DATA_MODE=demo`) using rich local sample data so you can explore every page, ledger, receipt PDF, and Admin module immediately.

When you are ready to connect your live Firebase project:

## 1. Create a Firebase Project
1. Go to [Firebase Console](https://console.firebase.google.com/) and create a project (e.g. `adarsh-hosiery`).
2. Enable:
   - **Authentication** → Email/Password (and optionally Phone OTP later).
   - **Cloud Firestore** → Production mode, region `asia-south1` (Mumbai).
   - **Cloud Storage** → Default bucket.
   - **Cloud Functions** (Blaze plan required for 2nd gen Functions).
   - **Firebase Hosting**.

## 2. Configure Environment Variables
1. Copy `.env.example` to `.env`:
   ```powershell
   Copy-Item .env.example .env
   ```
2. Fill in your Web App Firebase config values from **Project Settings → General → Your apps**.
3. Switch mode to live Firebase:
   ```env
   VITE_DATA_MODE=firebase
   ```

## 3. Deploy Security Rules, Indexes, Cloud Functions & Hosting
```powershell
npm install -g firebase-tools
firebase login
firebase use --add   # select your Firebase project

# Install & build Cloud Functions
cd functions
npm install
npm run build
cd ..

# Build frontend
npm run build

# Deploy everything
firebase deploy
```

## 4. Bootstrap Your Owner Account
Set custom claims `{ role: "owner", customerId: null }` on your Owner Firebase Auth UID once using the Firebase Admin SDK (or a one-off script), so Firestore Security Rules grant full Owner access.

## 5. Backups & Recovery Checklist (PDF §11)
- Schedule daily automated Firestore exports to a Cloud Storage bucket (`gcloud firestore export gs://<backup-bucket>/backups/...`).
- Keep Admin **Reports → Export CSV** monthly snapshots stored securely offline.
- Never delete posted `ledgerEntries`, `invoices`, `payments`, or `receipts`—use **Approved Adjustments (`ADJ-`)** and **Reversals (`REV-`)** only.
