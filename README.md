# FootPro — Employee Attendance Management

<p align="center">
  <img src="./assets/fulllogo.jpg" alt="FootPro Logo" height="80" />
</p>

<p align="center">
  A cross-platform attendance management solution built with <strong>Expo</strong> + <strong>React Native</strong>, featuring GPS geofencing, biometric verification, and a real-time admin console.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Expo-SDK%2057-000020?logo=expo" />
  <img src="https://img.shields.io/badge/React%20Native-0.86-61DAFB?logo=react" />
  <img src="https://img.shields.io/badge/TypeScript-6.0-3178C6?logo=typescript" />
  <img src="https://img.shields.io/badge/NativeWind-4.x-06B6D4?logo=tailwindcss" />
</p>

---

## Overview

FootPro is a production-ready attendance management platform for organizations with multiple office locations. It enforces location-based punch-in/out using GPS geofencing, optionally requiring biometric authentication, and provides a web-based admin console for super admins to manage settings, review activity, and assign employees to offices.

---

## Features

### Employee Mobile App
- 🔐 **Secure login** with JWT session management and auto-logout on token expiry
- 📍 **GPS Geofencing** — punch-in only allowed within configured office radius
- 👆 **Biometric authentication** — Face ID / Fingerprint verification before punch
- 🕐 **Real-time shift info** — current shift times, punch status, break tracking
- 📊 **Dashboard** — punctuality score, weekly attendance overview
- 🔄 **Pull-to-refresh** — live status updates

### Admin Web Console
- 📋 **Dashboard** — today's overview: punched-in count, late punches, absences, with-permission
- 👥 **Recent activity table** — all employee punch events with status badges
- 🏢 **Office assignment** — assign employees to offices from the activity table
- ⚙️ **Settings** — configure GPS coordinates, geofence radius, shift times per office
- 📤 **CSV export** — download attendance report for any date
- ➕ **Add new offices** — create office locations inline

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Expo SDK 57 (React Native 0.86, React 19.2) |
| Language | TypeScript 6 |
| Navigation | React Navigation 6 (Native Stack + Bottom Tabs) |
| State — Server | TanStack Query v5 |
| State — Global | Zustand |
| Forms | React Hook Form + Zod |
| Styling | NativeWind v4 (Tailwind CSS for React Native) |
| GPS | expo-location |
| Biometrics | expo-local-authentication |
| Secure Storage | expo-secure-store |
| Build & Deploy | EAS Build / EAS Submit |

---

## Project Structure

```
src/
├── api/                  # Authenticated fetch client (authFetch), base URL config
├── components/
│   ├── admin/            # Admin-specific components (GeofenceRow, AssignOfficeModal, AdminShell…)
│   ├── common/           # Shared UI primitives (Card, PrimaryButton…)
│   ├── dashboard/        # Employee dashboard widgets
│   └── ui/               # Global UI (Toast system)
├── constants/            # Design tokens (theme), error codes & messages
├── features/
│   ├── admin/            # Admin repository, hooks (settings, dashboard, office assignment)
│   ├── attendance/       # Punch repository, attendance hooks
│   ├── auth/             # Login, session restore, useAuth hook
│   ├── dashboard/        # Employee dashboard data hooks
│   └── location/         # Location validation hook, authorized locations repository
├── navigation/           # RootNavigator, MainTabNavigator, typed route params
├── screens/
│   ├── admin/            # AdminDashboardScreen, AdminSettingsScreen
│   ├── auth/             # LoginScreen
│   └── dashboard/        # DashboardScreen (employee)
├── services/             # locationService (geofence math + GPS retry), biometricService
├── store/                # Zustand: sessionStore, toastStore
├── storage/              # SecureStore wrapper (token persistence)
├── types/                # Domain TypeScript interfaces (Employee, Attendance, CenterSettings…)
├── utils/                # geo.ts (Haversine distance), roles, toast helpers
└── validation/           # Zod schemas (login, admin settings)
```

---

## Getting Started

### Prerequisites

- Node.js 18+
- Expo CLI (`npm install -g expo-cli`)
- iOS: Xcode (Mac only) / Android: Android Studio

### Install & Run

```bash
npm install
npx expo start
```

| Key | Action |
|---|---|
| `i` | Open iOS Simulator (Mac only) |
| `a` | Open Android Emulator |
| `w` | Open in browser (web/admin console) |
| Scan QR | Open in Expo Go on your phone |

---

## Environment Configuration

Create a `.env.local` file in the project root:

```env
EXPO_PUBLIC_API_BASE_URL=https://your-api-server.com
```

> The API base URL is read by `src/config/env.ts`. All authenticated requests automatically attach the stored JWT as a `Bearer` token via `src/api/apiClient.ts`.

---

## Building for Distribution

### Android — APK (Ad Hoc)

```bash
eas build -p android --profile preview
```

Produces a shareable `.apk` file installable on any Android device.

### iOS — Ad Hoc (up to 100 devices)

```bash
# Step 1: Register test devices (scan QR on each iPhone)
eas device:create

# Step 2: Build signed .ipa
eas build -p ios --profile preview
```

Testers install directly from the EAS install link — no App Store required.

### Web — Custom Domain

```bash
# For admin.attendanceui.com (root domain)
node scripts/build-web.js root

# For app.footpro.in/attendanceui/ (sub-path)
node scripts/build-web.js domain

# For GitHub Pages (chandrubanu.github.io/Reactnativeapp/)
node scripts/build-web.js github
```

Upload the contents of the generated `dist-domain/` or `dist/` folder to your web server.

### Production (App Store / Play Store)

```bash
eas build -p ios --profile production
eas build -p android --profile production
eas submit -p ios
eas submit -p android
```

---

## Deployment URLs

| Target | URL |
|---|---|
| Admin Web (GitHub Pages) | https://chandrubanu.github.io/Reactnativeapp/ |
| Admin Web (Custom Domain) | https://admin.attendanceui.com |

---

## Key Architectural Decisions

### Auth & Session
- JWT stored in `expo-secure-store` (encrypted on-device)
- Auto-logout on `401` — `apiClient.ts` calls `clearSession()` on any unauthorized response, causing `RootNavigator` to swap to Login immediately without manual navigation

### GPS Geofencing
- Up to 3 GPS samples taken with retry (1.2 s apart) to improve indoor accuracy
- Accuracy warnings shown in UI but do **not** block punch — coordinates decide `isInside`
- Reported accuracy is capped at 100 m in the punch payload to prevent server-side accuracy gates from rejecting valid indoor punches

### Role-Based Access
- `isSuperAdmin()` checked in both `RootNavigator` (route guard) and individual screens (defence-in-depth)
- Web platform auto-routes super admins to the Admin Console; mobile shows the employee dashboard

### Toast Notifications
- Global Zustand-powered toast system (`src/store/toastStore.ts`)
- Imperative API: `toast.success()` / `toast.error()` callable from repositories and hooks
- Auto-dismisses after 4 s with slide-in/fade animation; works on both web and mobile

---

## Running Tests

```bash
npm test
```

Covers geofence boundary math, Haversine distance accuracy, multi-location nearest-center selection, inactive location handling, and all attendance state machine transitions.

---

## License

Private — All rights reserved © FootPro
