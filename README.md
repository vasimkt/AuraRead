# AuraRead — Audiobook & E-Book Reading Platform

A full-stack, cross-platform **Audiobook & E-Book Reading Application** featuring a Python FastAPI REST API, MySQL relational database, React + Tailwind Admin Publishing Studio, and an Android Studio–ready React Native (Expo) mobile client (`com.auraread.app`).

---

## Project Architecture

```text
AuraRead/
├── backend-api/          # Python FastAPI REST API, JWT Auth + Refresh, Whispersync, HTTP 206 Streaming
├── admin-web/            # React + TypeScript + Vite + Tailwind CSS v4 Admin Publishing Console
├── mobile-app/           # React Native (Expo SDK 58) + native Android Studio project (com.auraread.app)
│   └── android/          # Android Studio Gradle project (settings.gradle, app/build.gradle, Manifest)
└── database/             # MySQL schema.sql, migrations/, and sample public-domain seed.sql
```

---

## Seeded Demo Accounts & Catalog

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin (`ROLE_ADMIN`)** | `admin@auraread.app` | `Admin@1234` |
| **Reader (`ROLE_USER`)** | `reader@auraread.app` | `Reader@1234` |

Includes 5 categories (`Philosophy`, `Classic Fiction`, `History & Strategy`, `Science & Tech`, `Self-Growth & Focus`), 2 home banners, and 3 multi-chapter public-domain titles (*Meditations*, *The Art of War*, *The Time Machine*) with playable audio chapters and cover artwork.

---

## 1. Database Setup (`/database`)

Start MySQL (e.g., XAMPP MySQL on `127.0.0.1:3306`) and import schema + seed data (the FastAPI startup also runs these idempotently on first boot):

```bash
mysql -u root < database/schema.sql
mysql -u root < database/seed.sql
```

---

## 2. Backend REST API (`/backend-api`)

```powershell
cd backend-api
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

- **Health Check:** `http://127.0.0.1:8000/health`
- **Interactive API Docs (Swagger):** `http://127.0.0.1:8000/docs`
- **HTTP Range Streaming (`206 Partial Content`):** `GET /api/v1/media/audio/<file>`

Run backend tests (against MySQL):
```powershell
.\.venv\Scripts\python.exe -m pytest -v
```

---

## 3. Admin Web Dashboard (`/admin-web`)

```powershell
cd admin-web
npm install
npm run dev
```

Open `http://localhost:5173` and sign in with `admin@auraread.app` / `Admin@1234` to view analytics, upload books/chapters, manage categories & featured banners, moderate users & reviews, and inspect audit logs.

---

## 4. Mobile App & Android Studio (`/mobile-app`)

### Option A — Open in Android Studio
1. Open **Android Studio** -> **Open** -> select `AuraRead/mobile-app/android`.
2. Ensure `backend-api` is running on port `8000` (Android Emulator reaches the host PC at `http://10.0.2.2:8000`, pre-configured by default).
3. Click **Run 'app'** (`com.auraread.app`) on your Android Virtual Device or USB phone.

### Option B — Run via Expo / Expo Go (Physical Phone or Emulator)
```powershell
cd mobile-app
npm install
npx expo start
```
- Press `a` for Android Emulator (`10.0.2.2:8000`) or scan the QR code with **Expo Go** on Android/iPhone on the same Wi-Fi (auto-detects your PC LAN IP on port `8000`).
