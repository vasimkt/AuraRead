# AuraRead — Audiobook & E-Book Reading Platform

A full-stack, cross-platform **Audiobook & E-Book Reading Application** featuring a Python FastAPI REST API, MySQL relational database, React + Tailwind Admin Publishing Studio, and an Android Studio–ready React Native (Expo SDK 58) mobile client (`com.auraread.app`).

---

## Project Architecture

```text
AuraRead/
├── backend-api/          # Python FastAPI REST API, JWT Auth + Refresh, Whispersync, HTTP 206 Streaming
├── admin-web/            # React + TypeScript + Vite + Tailwind CSS v4 Admin Publishing Studio
├── mobile-app/           # React Native (Expo SDK 58) + native Android Studio project (com.auraread.app)
│   └── android/          # Android Studio Gradle project (settings.gradle, app/build.gradle, Manifest)
└── database/             # MySQL schema.sql, migrations/, and sample public-domain seed.sql
```

### Mobile App Highlights (`mobile-app/`)

- **Discover (`Playlist | Covers | Genres | Authors`):** Purple-wave UI with animated audio visualizers, quick play, and 1-tap offline saving.
- **Book Reels:** Full-screen vertical paging feed with Ken Burns cover motion, animated quote tickers, audio previews, and quick save/like controls.
- **Offline Audiobook & E-Book Downloader:** Download catalog audiobooks + e-books with real-time progress rings or import public `.mp3`/`.wav` audiobooks and `.txt`/`.md` e-books via direct URL into an offline device vault.
- **5-Band Equalizer & Audio FX:** Interactive SVG Bezier frequency curve (`Voice Boost`, `Studio`, `Deep Bass`, `Night`), Bass Boost & Virtualizer 3D rotary dials, and master volume controls.
- **Voice / Mood Book Identify:** Concentric pulsing mic orb with instant mood/title/quote book matching.

---

## Seeded Demo Accounts & Catalog

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin (`ROLE_ADMIN`)** | `admin@auraread.app` | `Admin@1234` |
| **Reader (`ROLE_USER`)** | `reader@auraread.app` | `Reader@1234` |

Includes 5 categories (`Philosophy`, `Classic Fiction`, `History & Strategy`, `Science & Tech`, `Self-Growth & Focus`), 2 home banners, and 3 multi-chapter public-domain titles (*Meditations*, *The Art of War*, *The Time Machine*) with playable audio chapters and cover artwork.

---

## Zero-to-Full Windows + Android Studio Setup Guide

Follow these steps in order on a clean Windows machine from `git clone` to running the full app in Android Studio.

### 0. Prerequisites (Install on Windows)

1. **Git for Windows** — [git-scm.com](https://git-scm.com/download/win)
2. **Node.js (LTS, v20+ recommended)** & `npm` — [nodejs.org](https://nodejs.org/)
3. **Python 3.10+** (check *"Add Python to PATH"* during installation) — [python.org](https://www.python.org/downloads/)
4. **MySQL 8.x / MariaDB** (e.g., [XAMPP](https://www.apachefriends.org/) with MySQL running on `127.0.0.1:3306`)
5. **Java JDK 17** (LTS) — [Adoptium Temurin 17](https://adoptium.net/) or Microsoft Build of OpenJDK 17
6. **Android Studio** — [developer.android.com/studio](https://developer.android.com/studio)

#### Configure Android Studio SDK, NDK, CMake & Windows Environment Variables

1. Open **Android Studio** → **More Actions** (or **Tools**) → **SDK Manager**:
   - **SDK Platforms** tab: install **Android 16 (API 36)** (and optionally API 37).
   - **SDK Tools** tab (enable *Show Package Details* at the bottom right):
     - **Android SDK Build-Tools**
     - **Android Emulator**
     - **Android SDK Platform-Tools**
     - **NDK (Side by side)** → `27.1.12297006`
     - **CMake** → `3.22.1`
2. Add Windows Environment Variables (**Start** → search *"Edit the system environment variables"* → **Environment Variables**):
   - `ANDROID_HOME` = `C:\Users\<YourUsername>\AppData\Local\Android\Sdk`
   - `JAVA_HOME` = path to your JDK 17 folder (e.g. `C:\Program Files\Eclipse Adoptium\jdk-17...`)
   - Add `%ANDROID_HOME%\platform-tools` and `%JAVA_HOME%\bin` to your user `Path`.
3. **(Recommended on Windows)** Enable Windows Long Paths in an **Administrator PowerShell** to prevent CMake/Ninja 260-character path errors:
   ```powershell
   New-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem" -Name "LongPathsEnabled" -Value 1 -PropertyType DWORD -Force
   ```

---

### 1. Clone the Repository

> **Windows Tip:** Clone into a short path (such as `C:\dev\AuraRead`) to keep native C++/CMake build paths short.

```powershell
mkdir C:\dev
cd C:\dev
git clone https://github.com/vasimkt/AuraRead.git
cd AuraRead
```

---

### 2. Database Setup (`database/`)

1. Start **MySQL** (e.g., open **XAMPP Control Panel** and click **Start** on **MySQL**, listening on `127.0.0.1:3306`).
2. *(Optional)* FastAPI automatically creates the `auraread` database, tables, sample `.wav` audio files, and seed catalog on first startup. Only run manual SQL import if you want to pre-load it yourself (if `mysql` is not in your Windows `PATH`, replace `mysql` with `C:\xampp\mysql\bin\mysql.exe`):
   ```powershell
   mysql -u root -e "CREATE DATABASE IF NOT EXISTS auraread CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
   Get-Content .\database\schema.sql | mysql -u root auraread
   Get-Content .\database\seed.sql | mysql -u root auraread
   ```

---

### 3. Backend REST API (`backend-api/`)

Open **Terminal 1** in `AuraRead\backend-api`:

```powershell
cd backend-api
Copy-Item .env.example .env
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

If your MySQL user/password differs from `root` with an empty password, update `DATABASE_URL` in `backend-api\.env`:
```env
DATABASE_URL=mysql+pymysql://root:YOUR_PASSWORD@127.0.0.1:3306/auraread?charset=utf8mb4
JWT_SECRET=change-this-secret-in-production
```

Start the FastAPI server (bind to `0.0.0.0` so both the Android Emulator and LAN devices can reach it):
```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Verify the backend in your browser:
- **Health Check:** `http://127.0.0.1:8000/health` → `{"status":"ok","service":"AuraRead API"}`
- **Swagger API Docs:** `http://127.0.0.1:8000/docs`
- **HTTP Range Audio Streaming (`206 Partial Content`):** `GET /api/v1/media/audio/<file>`

Run backend tests (in a separate terminal):
```powershell
cd backend-api
.\.venv\Scripts\python.exe -m pytest -v
```

---

### 4. Admin Web Dashboard (`admin-web/`) *(Optional)*

Open **Terminal 2** in `AuraRead\admin-web`:

```powershell
cd admin-web
npm install
npm run dev
```

Open `http://localhost:5173` and sign in with `admin@auraread.app` / `Admin@1234` to manage books, chapters, categories, banners, users, reviews, and audit logs.

---

### 5. Install Mobile App Dependencies & Start Metro (`mobile-app/`)

> **Important:** You **must** run `npm install` in `mobile-app/` **before** opening `mobile-app/android` in Android Studio. Gradle autolinks native Android modules (`react-native`, `expo`, `react-native-reanimated`, `react-native-worklets`, etc.) directly from `mobile-app/node_modules/`.

Open **Terminal 3** in `AuraRead\mobile-app`:

```powershell
cd mobile-app
npm install
npx expo start --dev-client
```

Keep this Metro Bundler terminal running while developing and running the debug app from Android Studio. If your emulator or USB device cannot reach Metro automatically, run:
```powershell
adb reverse tcp:8081 tcp:8081
```

---

### 6. Build & Run in Android Studio (`mobile-app/android/`)

1. **Create an Emulator (if you don't have one):**
   - In Android Studio, open **Device Manager** → **Create Virtual Device** (e.g., *Medium Phone* or *Pixel* with an `x86_64` Google APIs system image, API 35–37).
   - Start the emulator (or connect a physical Android phone with **USB Debugging** enabled).
2. **Open the Native Android Project:**
   - In Android Studio, click **File → Open** and select:
     ```text
     AuraRead\mobile-app\android
     ```
   - Make sure **Settings → Build, Execution, Deployment → Build Tools → Gradle → Gradle JDK** is set to **JDK 17**.
3. **Wait for Gradle Sync:**
   - Android Studio will download Gradle (`9.4.1`), resolve Android/Expo dependencies, and configure CMake/Ninja native builds.
   - Wait until **Gradle Sync finished** appears in the bottom status bar.
4. **Run the App:**
   - Select the **`app`** run configuration (`com.auraread.app`) and your target emulator/device, then click **Run** (`Shift+F10`).
   - *(Alternative CLI build/run from `mobile-app/`: `npx expo run:android`)*

---

### 7. Connecting the Android App to the Backend API

- **Android Emulator:** Pre-configured to reach your PC's FastAPI server at `http://10.0.2.2:8000`.
- **Physical Android Phone (via USB):** Forward ports from your PC over ADB:
  ```powershell
  adb reverse tcp:8081 tcp:8081
  adb reverse tcp:8000 tcp:8000
  ```
  Then in the app go to **Profile → Backend API Connection**, tap **Localhost** (`http://localhost:8000`), and tap **Save & Test Backend** (or enter your PC's Wi-Fi LAN IP, e.g. `http://192.168.1.x:8000`).
- **Demo Login in the App:** On the **Profile** tab, tap **Demo User** (or sign in with `reader@auraread.app` / `Reader@1234`).

---

## Windows + Android Studio Troubleshooting

- **`ninja: error: mkdir(CMakeFiles/worklets.dir/...): No such file or directory` (260-char path limit):**
  `mobile-app/android/build.gradle` already applies `-DCMAKE_OBJECT_PATH_MAX=252` on Windows and handles spaces in Windows usernames. If you still hit path-length issues, enable `LongPathsEnabled` (see Step 0), move the repo to a short path like `C:\dev\AuraRead`, delete `mobile-app\node_modules\react-native-worklets\android\.cxx`, and re-sync Gradle.
- **`Unable to delete directory ...\.cmake\api\v1\reply` or `ninja: error: failed recompaction: Permission denied` during Gradle Sync:**
  `org.gradle.tooling.parallel=false` is configured in `mobile-app/android/gradle.properties` to prevent parallel sync threads from locking `.cxx` files on Windows. If a previous failed sync left locked `.cxx` folders, close any lingering `ninja`/`cmake` tasks, delete the affected module's `.cxx` folder inside `mobile-app\node_modules\<package>\android\.cxx`, and click **Sync Project with Gradle Files**.
- **App opens to a blank/splash screen or "Unable to load script":**
  Ensure `npx expo start --dev-client` is running in `mobile-app/`, and run `adb reverse tcp:8081 tcp:8081` so the emulator or USB device can reach Metro on port `8081`.
- **"Unreachable — verify FastAPI is running on port 8000":**
  Confirm `uvicorn` is running with `--host 0.0.0.0 --port 8000` (not `127.0.0.1` only), and allow port `8000` through Windows Defender Firewall if testing from a physical phone over Wi-Fi.
