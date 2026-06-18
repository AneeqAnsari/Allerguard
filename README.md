# AllerGuard 🛡️

An intelligent allergy detection app built with React Native and Expo. Scan food labels with your camera to detect allergens using on-device ML Kit OCR.

## Features

- 📷 **Camera-based OCR scanning** - Scan ingredient labels using Google ML Kit
- 🔍 **Allergen detection** - Automatically detect common allergens in food products
- 👤 **User profiles** - Set up personal allergy preferences
- 🔐 **Authentication** - Secure sign-in/sign-up with Supabase
- 📱 **Cross-platform** - Works on Android (iOS coming soon)

## Tech Stack

- **Framework**: React Native with Expo SDK 54
- **Navigation**: Expo Router (file-based routing)
- **Styling**: NativeWind (TailwindCSS for React Native)
- **OCR**: Google ML Kit Text Recognition (`@react-native-ml-kit/text-recognition`)
- **Camera**: Expo Camera
- **Backend**: Supabase (Authentication & Database)
- **Build**: EAS Build (Expo Application Services)

## Prerequisites

- Node.js >= 20.11.0
- npm or yarn
- Expo CLI (`npm install -g expo-cli`)
- EAS CLI (`npm install -g eas-cli`)
- Android device or emulator (for testing)
- Expo account (for EAS builds)

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/AneeqAnsari/allerguard.git
cd ALLERGUARD
```

### 2. Install dependencies

```bash
npm install
```

### 3. Environment & secrets (IMPORTANT)

This repository must not contain real API keys or service files. Example values are stored in `.env.example`. Copy it to a local `.env` (or set environment variables in your CI/EAS config) and fill in real values.

Create a `.env` file at the project root (this repo already ignores `.env`):

```env
# Supabase (public) - set from your Supabase project
EXPO_PUBLIC_SUPABASE_URL=your-supabase-url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key

# Firebase / Google (if using Firebase services)
EXPO_PUBLIC_FIREBASE_API_KEY=your-firebase-api-key
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=your-firebase-auth-domain
EXPO_PUBLIC_FIREBASE_PROJECT_ID=your-firebase-project-id
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=your-firebase-storage-bucket
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your-firebase-messaging-sender-id
EXPO_PUBLIC_FIREBASE_APP_ID=your-firebase-app-id
```

Native platform config files such as `google-services.json` and `GoogleService-Info.plist` should be placed locally when needed and must NOT be committed. They are present in this repository as redacted placeholders. Add your real copies locally (they are added to `.gitignore`).

### 4. Running the App

#### For Development (Expo Go - Limited Features)

```bash
npx expo start
```

> ⚠️ Note: ML Kit OCR won't work in Expo Go. Use a development build for full features.

#### For Development Build (Full Features with ML Kit OCR)

1. **Login to EAS**

   ```bash
   eas login
   ```

2. **Build the development client**

   ```bash
   eas build --profile development --platform android
   ```

   > This may take 10-15 minutes. Free tier users may experience queue times.

3. **Install the APK** on your Android device

   - Download from the EAS build link provided
   - Enable "Install from unknown sources" if prompted

4. **Start the dev server**

   ```bash
   npx expo start --dev-client
   ```

   If connection issues occur, try tunnel mode:

   ```bash
   npx expo start --dev-client --tunnel
   ```

   Or LAN mode (same WiFi required):

   ```bash
   npx expo start --dev-client --lan
   ```

5. **Connect your device**
   - Open the installed dev client app on your phone
   - Scan the QR code or enter the URL manually

## Project Structure

```
FRONTEND/
├── app/                    # App screens (Expo Router)
│   ├── (auth)/            # Authentication screens
│   │   ├── sign-in.tsx
│   │   └── sign-up.tsx
│   ├── (tabs)/            # Tab navigation screens
│   │   ├── home.tsx
│   │   ├── scan.tsx
│   │   ├── allergens.tsx
│   │   └── profileSetting.tsx
│   ├── scanCamera.tsx     # Camera OCR screen
│   ├── scanResults.tsx    # OCR results display
│   └── _layout.tsx        # Root layout
├── components/            # Reusable components
├── constants/             # Theme, colors, icons
├── hooks/                 # Custom React hooks
├── lib/                   # Database utilities
├── services/              # API services
├── assets/                # Images, fonts, icons
├── app.json              # Expo configuration
├── eas.json              # EAS Build configuration
└── package.json
```

## Key Features Implementation

### OCR Scanning

The app uses `@react-native-ml-kit/text-recognition` for on-device text extraction:

- ✅ No internet required for OCR
- ✅ No file size limits
- ✅ Fast, private processing on device

### Camera Flow

1. Navigate to **Scan** tab → Tap **"Start Scanning"**
2. Point camera at ingredient label
3. Tap the capture button
4. ML Kit extracts text automatically
5. View results and detected allergens

## Building for Production

### Android APK (for testing)

```bash
eas build --profile preview --platform android
```

### Android App Bundle (for Play Store)

```bash
eas build --profile production --platform android
```

## Git Workflow

### Creating a Feature Branch

```bash
git checkout -b your_name
```

This creates and switches to a new branch.

### Verify Current Branch

```bash
git branch
```

Your current branch will be highlighted.

### Pushing Changes

```bash
git add .
git commit -m "Your commit message"
git push origin your_branch_name
```

### Switching Branches

```bash
git checkout branch_name
```

## Troubleshooting

### "Failed to connect to 127.0.0.1:8081"

Your phone can't reach localhost. Use tunnel mode:

```bash
npx expo start --dev-client --tunnel
```

### "Android internal error" in dev client

1. Clear app data: **Settings > Apps > FRONTEND > Storage > Clear Data**
2. Uninstall and reinstall the APK
3. Ensure phone and PC are on the same WiFi network

### ML Kit not working / OCR not extracting text

ML Kit requires a **custom development build**. It will NOT work in Expo Go.
Build with: `eas build --profile development --platform android`

### Build fails with "splashscreen_logo not found"

Ensure `app.json` has the splash screen image path configured in plugins:

```json
[
  "expo-splash-screen",
  {
    "image": "./assets/images/splash-icon.png",
    "imageWidth": 200,
    "resizeMode": "contain",
    "backgroundColor": "#ffffff"
  }
]
```

### Build fails with "vision-camera-ocr" errors

Remove the incompatible package:

```bash
npm uninstall vision-camera-ocr
```

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License.

## Contact

For support or questions, use the in-app "Contact Support" feature or open an issue on GitHub.
