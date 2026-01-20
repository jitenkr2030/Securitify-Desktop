# Securitify LocalHub

<p align="center">
  <img src="docs/assets/logo.png" alt="Securitify Logo" width="200" />
</p>

<p align="center">
  <strong>India's First Offline-First Desktop Security Agency Platform</strong>
</p>

<p align="center">
  <a href="#features">Features</a> •
  <a href="#architecture">Architecture</a> •
  <a href="#getting-started">Getting Started</a> •
  <a href="#documentation">Documentation</a> •
  <a href="#contributing">Contributing</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-blue" alt="Platform" />
  <img src="https://img.shields.io/badge/License-MIT-green" alt="License" />
  <img src="https://img.shields.io/badge/Version-1.0.0-orange" alt="Version" />
</p>

## Overview

Securitify LocalHub is a comprehensive security agency management platform built with an offline-first architecture. It provides a complete solution for managing security personnel, shifts, incidents, alerts, and real-time monitoring, all accessible from a desktop application that works seamlessly even without internet connectivity.

### Key Highlights

- **Offline-First Design**: All data is stored locally and synced when connectivity is available
- **Cross-Platform Desktop App**: Built with Electron for Windows, macOS, and Linux
- **Real-Time Communication**: Socket.io integration for live updates
- **Mobile Companion App**: React Native app for guards in the field
- **Self-Contained**: No external dependencies required - runs entirely locally

## Features

### Core Features

- **Guard Management**: Comprehensive CRUD operations for security personnel
- **Shift Scheduling**: Plan and assign shifts with conflict detection
- **Attendance Tracking**: Real-time check-in/check-out with GPS verification
- **Incident Reporting**: Document incidents with photos and location data
- **Alert System**: Real-time alerts with severity levels and acknowledgment workflows
- **Location Management**: Manage secured locations and patrol routes
- **Reporting**: Generate operational reports and analytics

### Technical Features

- **Offline-First Architecture**: SQLite database with automatic sync
- **Real-Time Updates**: Socket.io for instant notifications
- **Modern UI/UX**: Dark theme with responsive design
- **Security**: JWT authentication with secure token storage
- **Cross-Platform**: Windows, macOS, and Linux support
- **Mobile Support**: Companion app for iOS and Android

## Architecture

```
securitify-localhub/
├── apps/
│   ├── desktop-shell/        # Electron desktop application
│   └── mobile-app/           # React Native mobile app
├── packages/
│   ├── server/               # Express.js backend API
│   └── shared-types/         # Shared TypeScript types
├── docs/                     # Documentation
└── .github/                  # CI/CD workflows
```

### Technology Stack

#### Desktop Application
- **Framework**: Electron + React + TypeScript
- **State Management**: React hooks with context
- **UI Components**: Custom components with Heroicons
- **Build Tool**: Vite

#### Backend Server
- **Framework**: Express.js with TypeScript
- **Database**: SQLite with Prisma ORM
- **Real-Time**: Socket.io
- **Authentication**: JWT with bcrypt

#### Mobile Application
- **Framework**: React Native with Expo
- **State Management**: Zustand + TanStack Query
- **Local Storage**: MMKV (high-performance key-value)
- **Camera**: expo-camera for photo capture

#### DevOps
- **CI/CD**: GitHub Actions
- **Testing**: Vitest + Supertest
- **Package Manager**: npm with workspaces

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
   npm install
   ```

3. **Set up the database**
   ```bash
   cd packages/server
   npm run db:generate
   npm run db:push
   npm run db:seed
   ```

4. **Start the development server**
   ```bash
   cd packages/server
   npm run dev
   ```

5. **Start the desktop application** (in a new terminal)
   ```bash
   cd apps/desktop-shell
   npm run dev
   ```

### Running Tests

```bash
# Run all tests
npm test

# Run server tests
cd packages/server && npm test

# Run with coverage
npm run test:coverage
```

### Building for Production

```bash
# Build server
cd packages/server && npm run build

# Build desktop app
cd apps/desktop-shell && npm run build

# Build mobile app
cd apps/mobile-app && npm run build
```

## Documentation

### API Documentation

The API is documented using OpenAPI/Swagger. Access the documentation at:

- Development: `http://localhost:3000/api-docs`
- Generated spec: `packages/server/src/docs/openapi.json`

### Guides

- [Getting Started Guide](docs/getting-started.md)
- [API Reference](docs/api-reference.md)
- [Offline Sync Guide](docs/offline-sync.md)
- [Deployment Guide](docs/deployment.md)
- [Contributing Guide](docs/contributing.md)

### Architecture Documentation

- [System Architecture](docs/architecture/overview.md)
- [Database Schema](docs/architecture/database.md)
- [API Design](docs/architecture/api-design.md)
- [Real-Time Events](docs/architecture/realtime.md)

## Contributing

We welcome contributions! Please see our [Contributing Guide](docs/contributing.md) for details.

### Development Workflow

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Code Style

- TypeScript with strict mode
- ESLint for code linting
- Prettier for code formatting
- Conventional commits

## Security

For security vulnerabilities, please email security@securitify.com instead of opening a public issue.

### Security Features

- JWT token-based authentication
- Secure token storage with platform-specific APIs
- Input validation with Zod
- Rate limiting on all endpoints
- CORS configuration
- Helmet.js security headers

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Support

- **Documentation**: [docs.securitify.com](https://docs.securitify.com)
- **Issues**: [GitHub Issues](https://github.com/securitify/localhub/issues)
- **Email**: support@securitify.com

## Acknowledgments

- [Electron](https://www.electronjs.org/) - Desktop application framework
- [React](https://reactjs.org/) - UI library
- [Prisma](https://www.prisma.io/) - Database ORM
- [Socket.io](https://socket.io/) - Real-time communication
- [TanStack Query](https://tanstack.com/query) - Data fetching and caching
- [Heroicons](https://heroicons.com/) - Icon library
