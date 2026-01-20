# Securitify LocalHub (Legacy Repository)

> **⚠️ DEPRECATED: This repository is no longer actively maintained for new development.**
>
> **For current development, please use the new monorepo structure at `/workspace` with the following packages:**
> - `securitify-desktop` - Electron desktop application
> - `securitify-mobile` - React Native mobile application
> - `securitify-server` - Express.js API server
> - `securitify-web` - Next.js web application
> - `securitify-shared` - Shared types and utilities

## Overview

This directory contains the original Securitify LocalHub repository structure, which served as the initial development repository for the platform. It includes the original desktop shell application, mobile application, server package, and shared types that were the foundation of the Securitify platform.

The code in this directory is preserved for historical reference and for any teams still running legacy deployments. However, all active development has migrated to the new monorepo structure where each application is a top-level package with proper workspace configuration.

## Why This Was Deprecated

The original repository structure used npm workspaces with a nested package structure under `apps/` and `packages/` directories. While functional, this structure had several limitations that prompted the migration to a new monorepo layout:

The nested structure made it difficult to understand the relationship between applications at a glance. Each application was buried several directory levels deep, requiring developers to navigate complex paths to access the code they needed to modify. The new structure places each application at the root level, making the architecture immediately visible.

Dependency management became complex as the workspace grew. The nested structure required careful attention to dependency hoisting and version resolution. The new structure provides cleaner dependency isolation while still benefiting from workspace optimization.

TypeScript configuration required inheritance chains that were difficult to maintain and debug. Each nested package needed its own tsconfig that extended parent configurations, creating fragile build pipelines. The new structure uses a base configuration that all packages extend independently.

## Migration Guide

### If You Are Maintaining Legacy Deployments

If your organization is currently running deployments based on this repository structure, you have several options for moving forward:

The recommended approach is to migrate to the new monorepo structure. This provides access to all current features, security updates, and performance improvements. The migration process involves exporting your database, configuring the new environment variables, and redeploying with your existing data.

If migration is not immediately feasible, you can continue using this repository for the short term. However, be aware that no security patches or feature updates will be provided. This repository is effectively in maintenance-only mode for existing deployments.

### For New Development

All new development should use the new monorepo structure. Clone the repository and work within the appropriate package directory based on what you are developing:

For desktop application development, work in the `securitify-desktop` directory. This contains the Electron-based offline-first desktop client with full offline capabilities.

For mobile application development, work in the `securitify-mobile` directory. This contains the React Native application for field guards with offline sync capabilities.

For server development, work in the `securitify-server` directory. This contains the Express.js API server with Socket.io for real-time communication.

For web dashboard development, work in the `securitify-web` directory. This contains the Next.js administration interface.

For shared utilities or type definitions, work in the `securitify-shared` directory. This contains types, schemas, and utilities used across all applications.

## Original Documentation

The following sections contain the original README content from this repository for historical reference.

---

### Original Overview

Securitify LocalHub is a comprehensive security agency management platform built with an offline-first architecture. It provides a complete solution for managing security personnel, shifts, incidents, alerts, and real-time monitoring, all accessible from a desktop application that works seamlessly even without internet connectivity.

### Key Highlights

- **Offline-First Design**: All data is stored locally and synced when connectivity is available
- **Cross-Platform Desktop App**: Built with Electron for Windows, macOS, and Linux
- **Real-Time Communication**: Socket.io integration for live updates
- **Mobile Companion App**: React Native app for guards in the field
- **Self-Contained**: No external dependencies required - runs entirely locally

### Original Architecture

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

### Original Technology Stack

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

### Original Installation

1. Clone the repository
   ```bash
   git clone https://github.com/securitify/localhub.git
   cd securitify-localhub
   ```

2. Install dependencies
   ```bash
   npm install
   ```

3. Set up the database
   ```bash
   cd packages/server
   npm run db:generate
   npm run db:push
   npm run db:seed
   ```

4. Start the development server
   ```bash
   cd packages/server
   npm run dev
   ```

5. Start the desktop application (in a new terminal)
   ```bash
   cd apps/desktop-shell
   npm run dev
   ```

### Original Features

#### Core Functionality

- **Guard Management**: Comprehensive CRUD operations for security personnel
- **Shift Scheduling**: Plan and assign shifts with conflict detection
- **Attendance Tracking**: Real-time check-in/check-out with GPS verification
- **Incident Reporting**: Document incidents with photos and location data
- **Alert System**: Real-time alerts with severity levels and acknowledgment workflows
- **Location Management**: Manage secured locations and patrol routes
- **Reporting**: Generate operational reports and analytics

#### Technical Features

- **Offline-First Architecture**: SQLite database with automatic sync
- **Real-Time Updates**: Socket.io for instant notifications
- **Modern UI/UX**: Dark theme with responsive design
- **Security**: JWT authentication with secure token storage
- **Cross-Platform**: Windows, macOS, and Linux support
- **Mobile Support**: Companion app for iOS and Android

### Kubernetes Configuration

This repository includes a comprehensive Kubernetes deployment configuration in the `ops/k8s/` directory. These manifests were designed for production deployment to Kubernetes clusters and include configurations for:

- Deployment and scaling of server pods
- PostgreSQL and Redis stateful sets
- Network policies for security
- Horizontal pod autoscaling
- Resource limits and requests
- Config maps and secrets management

The Kubernetes configuration has been migrated to the new monorepo structure and is maintained there.

### Phase Documentation

Several phase completion documents are available in the `docs/` directory:

- **PHASE6_COMPLETION.md**: Documents the completion of performance optimization and production hardening features
- **PHASE7_COMPLETION.md**: Documents the completion of advanced enterprise features including reporting, maps, and analytics
- **PHASE7_PLAN.md**: Contains the original planning documentation for Phase 7 features

These documents provide historical context on the development progression but are superseded by the new monorepo documentation.

### Security Considerations

If you are maintaining a legacy deployment based on this repository, be aware of the following security considerations:

- The JWT secret used in this deployment should be rotated periodically
- Database credentials should be stored securely and not committed to version control
- The SQLite database used in development should be replaced with PostgreSQL for production
- TLS/SSL should be configured for all network communication
- Rate limiting should be enabled on all API endpoints

### Getting Help

For organizations requiring assistance with migration from this legacy structure to the new monorepo:

- Review the new monorepo documentation at `MONOREPO_SETUP.md`
- Consult the README files in each package directory for package-specific guidance
- Contact the development team for enterprise migration support

## License

This project is licensed under the MIT License. See the LICENSE file in the project repository for full license details.
