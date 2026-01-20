# Securitify LocalHub - Desktop Shell

<p align="center">
  <img src="docs/assets/screenshot.png" alt="Desktop Shell Screenshot" width="800" />
</p>

<p align="center">
  <strong>Desktop application for security agency management</strong>
</p>

<p align="center">
  <a href="#features">Features</a> •
  <a href="#getting-started">Getting Started</a> •
  <a href="#development">Development</a> •
  <a href="#building">Building</a>
</p>

## Features

### Core Functionality

- **Dashboard Overview**: Real-time view of security operations with key metrics
- **Guards Management**: Complete CRUD operations for security personnel
- **Shift Scheduling**: Plan and assign shifts to guards
- **Attendance Tracking**: Monitor check-in/check-out times
- **Incident Management**: Report and track security incidents
- **Alert System**: View and acknowledge security alerts
- **Reports**: Generate operational reports and analytics
- **Settings**: Configure application preferences

### Technical Features

- **Offline-First**: Works without internet connection
- **Real-Time Updates**: Instant updates when connected to server
- **Modern UI**: Dark theme with responsive design
- **System Integration**: Native window controls and system tray
- **Server Management**: Built-in server start/stop controls

## Getting Started

### Prerequisites

- Node.js 18.x or higher
- npm 9.x or higher
- Git

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/securitify/localhub.git
   cd securitify-localhub
   ```

2. **Install dependencies**
   ```bash
   cd apps/desktop-shell
   npm install
   ```

3. **Start the development server** (in a separate terminal)
   ```bash
   cd packages/server
   npm run dev
   ```

4. **Start the desktop application**
   ```bash
   cd apps/desktop-shell
   npm run dev
   ```

The desktop application will open automatically at `http://localhost:5173`

### Development Mode

The desktop shell runs in development mode with:

- Hot Module Replacement (HMR) for instant updates
- Developer tools open by default
- Debug logging enabled

## Project Structure

```
desktop-shell/
├── src/
│   ├── main/                 # Electron main process
│   │   ├── index.ts          # Entry point
│   │   ├── server-manager.ts # Server lifecycle management
│   │   └── tray.ts           # System tray implementation
│   ├── preload/              # IPC bridge
│   │   └── index.ts
│   ├── renderer/             # React application
│   │   ├── App.tsx           # Main app component
│   │   ├── index.tsx         # Entry point
│   │   ├── components/       # React components
│   │   │   ├── Sidebar.tsx
│   │   │   ├── Dashboard.tsx
│   │   │   ├── GuardsManager.tsx
│   │   │   ├── ShiftsManager.tsx
│   │   │   ├── AttendanceManager.tsx
│   │   │   ├── AlertsManager.tsx
│   │   │   ├── IncidentsManager.tsx
│   │   │   ├── ReportsManager.tsx
│   │   │   ├── SettingsManager.tsx
│   │   │   └── ...
│   │   ├── hooks/            # Custom React hooks
│   │   │   └── useService.ts
│   │   ├── styles/           # CSS styles
│   │   │   └── index.css
│   │   └── types/            # TypeScript types
│   └── resources/            # Assets and icons
├── dist/                     # Production build output
├── electron-builder.config.js
├── vite.config.ts
└── package.json
```

## Building for Production

### Quick Build

```bash
npm run build
```

### Platform-Specific Builds

```bash
# Windows (NSIS installer)
npm run build:win

# macOS (DMG)
npm run build:mac

# Linux (AppImage)
npm run build:linux
```

### Build with Installer

```bash
# Build for all platforms
npm run build:all
```

### Build Configuration

Edit `electron-builder.config.js` to customize:

- Application ID and name
- Icon paths
- Publisher information
- Installer options

## IPC Communication

The desktop shell communicates with the main process via IPC channels:

### Main Process → Renderer

- `server-status-changed`: Server status updates
- `theme-changed`: Theme changes

### Renderer → Main

- `window-minimize`: Minimize window
- `window-maximize`: Maximize/restore window
- `window-close`: Close window
- `server-start`: Start the backend server
- `server-stop`: Stop the backend server
- `server-get-status`: Get current server status

### Preload Script

The preload script (`src/preload/index.ts`) exposes safe APIs to the renderer process through `contextBridge`.

## Dependencies

### Production Dependencies

- **electron**: Desktop application framework
- **react**: UI library
- **react-dom**: React DOM renderer
- **@heroicons/react**: Icon library
- **@tanstack/react-query**: Data fetching

### Development Dependencies

- **vite**: Build tool
- **typescript**: TypeScript compiler
- **electron-builder**: Package builder
- **eslint**: Code linting
- **prettier**: Code formatter

## Troubleshooting

### Server Won't Start

1. Check if port 3000 is in use
2. Verify the server package is built: `cd packages/server && npm run build`
3. Check logs in the terminal

### Blank Screen

1. Open developer tools (F12)
2. Check for JavaScript errors
3. Verify the server is running

### Build Failures

1. Ensure all dependencies are installed: `npm install`
2. Clear cache: `rm -rf node_modules/.vite`
3. Rebuild: `npm run build`

## Contributing

See the main [Contributing Guide](../../docs/contributing.md) for details.

## License

MIT License - see the [LICENSE](../../LICENSE) file for details.
