# Securitify LocalHub - Mobile App

<p align="center">
  <img src="docs/assets/mobile-screenshots.png" alt="Mobile App Screenshots" width="800" />
</p>

<p align="center">
  <strong>Companion mobile application for security guards</strong>
</p>

<p align="center">
  <a href="#features">Features</a> •
  <a href="#getting-started">Getting Started</a> •
  <a href="#development">Development</a> •
  <a href="#building">Building</a>
</p>

## Features

### Core Functionality

- **Guard Dashboard**: View current shift and status
- **Incident Reporting**: Report incidents with photos and location
- **Shift Management**: View scheduled shifts
- **Attendance**: Check in/out with GPS verification
- **Real-Time Alerts**: Receive and acknowledge alerts
- **Status Management**: Toggle duty status (on duty/on break/off duty)

### Technical Features

- **Offline-First**: Full functionality without internet
- **Auto-Sync**: Automatic sync when connectivity is restored
- **Secure Storage**: Tokens stored securely with Expo SecureStore
- **Camera Integration**: Photo capture for incident reports
- **Real-Time Updates**: Socket.io for live notifications
- **Background Sync**: Queue operations when offline

## Getting Started

### Prerequisites

- Node.js 18.x or higher
- npm 9.x or higher
- Expo CLI (`npm install -g expo-cli`)
- iOS Simulator (macOS) or Android Studio (for emulator)

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/securitify/localhub.git
   cd securitify-localhub
   ```

2. **Install dependencies**
   ```bash
   cd apps/mobile-app
   npm install
   ```

3. **Start the development server**
   ```bash
   npm start
   ```

4. **Run on simulator/device**
   ```bash
   # iOS
   npm run ios

   # Android
   npm run android

   # Web
   npm run web
   ```

### Server Connection

By default, the app connects to `http://localhost:3000`. To connect to a different server:

1. Create a `.env` file in the app directory:
   ```bash
   cp .env.example .env
   ```

2. Update the API URL:
   ```
   EXPO_PUBLIC_API_URL=http://YOUR_SERVER_IP:3000
   ```

3. Restart the development server

## Project Structure

```
mobile-app/
├── src/
│   ├── App.tsx                    # Entry point
│   ├── components/                # Reusable UI components
│   ├── features/                  # Feature-based modules
│   │   ├── auth/                  # Authentication screens
│   │   ├── dashboard/             # Dashboard screen
│   │   ├── incidents/             # Incident reporting
│   │   └── shifts/                # Shift management
│   ├── navigation/                # React Navigation setup
│   ├── services/                  # External services
│   │   ├── api.ts                 # API client
│   │   └── socket.ts              # Socket.io client
│   ├── store/                     # State management
│   │   ├── authStore.ts           # Authentication state
│   │   └── offlineStore.ts        # Offline queue
│   ├── theme/                     # Theme configuration
│   └── utils/                     # Helper functions
├── App.tsx
├── app.json
├── babel.config.js
├── package.json
└── tsconfig.json
```

## Key Technologies

### State Management

- **Zustand**: Lightweight state management for auth and offline state
- **TanStack Query**: Server state with caching and persistence
- **MMKV**: High-performance local storage for query cache

### Networking

- **Axios**: HTTP client with interceptors
- **Socket.io Client**: Real-time communication
- **NetInfo**: Network status detection

### Storage

- **Expo SecureStore**: Secure token storage (iOS Keychain, Android Keystore)
- **MMKV**: Fast key-value storage for caching

### Camera

- **expo-camera**: Camera access for photo capture
- **expo-image-manipulator**: Image compression and resizing

## Offline-First Architecture

### How It Works

1. **Initial Load**: App loads cached data from MMKV storage
2. **Network Check**: NetInfo determines connectivity status
3. **Data Sync**: If online, fetches fresh data from server
4. **Queue Operations**: Offline operations are queued in persistent storage
5. **Auto-Sync**: When back online, queued operations are processed

### Offline Queue

The offline store manages pending operations:

```typescript
interface PendingOperation {
  id: string;
  type: 'incident' | 'check_in' | 'check_out' | 'status_change';
  payload: unknown;
  timestamp: string;
  retryCount: number;
  maxRetries: number;
}
```

Operations are retried with exponential backoff and moved to a failed state after max retries.

## Socket.io Events

### Client → Server

- `auth:join`: Authenticate socket connection
- `geo:update`: Send location coordinates
- `incident:create`: Notify of new incident
- `status:change`: Update guard status
- `room:join`: Join site-specific room
- `room:leave`: Leave site-specific room

### Server → Client

- `alert:broadcast`: Receive security alert
- `alert:new`: New alert notification
- `incident:acknowledged`: Incident confirmation
- `shift:updated`: Schedule change notification
- `status:update`: Guard status change broadcast
- `server:announcement`: Server-wide announcements

## Building for Production

### Development Build

```bash
# Install EAS CLI
npm install -g eas-cli

# Login to Expo
eas login

# Create build
eas build -p ios --profile development
eas build -p android --profile development
```

### Production Build

```bash
# iOS App Store
eas build -p ios --profile production

# Google Play Store
eas build -p android --profile production
```

### Local Build

```bash
# Build iOS (macOS only)
npm run build:ios

# Build Android
npm run build:android
```

## Configuration

### Environment Variables

Create a `.env` file:

```env
EXPO_PUBLIC_API_URL=http://localhost:3000
EXPO_PUBLIC_SOCKET_URL=ws://localhost:3000
```

### App Configuration

Edit `app.json` for:

- App name and slug
- Bundle identifier
- Version and build number
- Splash screen
- Permissions

## Troubleshooting

### Metro Bundler Issues

```bash
# Clear cache
npm start -- --clear

# Reset cache
npx react-native start --reset-cache
```

### Socket Connection Failures

1. Verify server is running
2. Check IP address in `.env`
3. Ensure CORS is configured on server
4. Check firewall settings

### Camera Permission Denied

1. Check app.json for camera permissions
2. Clear app data and reinstall
3. Check device settings for camera access

### Build Errors

```bash
# Clear dependencies
rm -rf node_modules
rm -rf ios/Pods
rm -rf android/.gradle

# Reinstall
npm install
cd ios && pod install
```

## Contributing

See the main [Contributing Guide](../../docs/contributing.md) for details.

## License

MIT License - see the [LICENSE](../../LICENSE) file for details.

## Screenshots

<p align="center">
  <img src="docs/assets/mobile-dashboard.png" alt="Dashboard" width="200" />
  <img src="docs/assets/mobile-incidents.png" alt="Incidents" width="200" />
  <img src="docs/assets/mobile-alerts.png" alt="Alerts" width="200" />
  <img src="docs/assets/mobile-settings.png" alt="Settings" width="200" />
</p>
