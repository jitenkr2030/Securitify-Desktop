# Securitify Desktop

**India's First Offline-First Desktop Security Agency Platform**

[![Electron](https://img.shields.io/badge/Electron-28-blue)](https://www.electronjs.org/)
[![React](https://img.shields.io/badge/React-18-blue)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-blue)](https://www.typescriptlang.org/)
[![License](https://img.shields.io/badge/License-MIT-green)](LICENSE)

## Overview

Securitify Desktop is an Electron-based offline-first desktop client designed specifically for security agencies in India. This application provides a comprehensive security guard management solution that operates fully offline while seamlessly synchronizing data with the central server when connectivity is restored. Built with modern web technologies including Electron 28, React 18, and TypeScript, the application delivers a native desktop experience with the flexibility and rapid development cycle of web technologies.

The platform addresses a critical gap in the Indian security industry by providing security agencies with a robust, reliable tool for managing their operations even in areas with poor or intermittent internet connectivity. All data is stored locally using Better-SQLite3, ensuring that guards and supervisors can continue their work uninterrupted regardless of network conditions. The intelligent synchronization engine handles conflict resolution and data reconciliation automatically, giving administrators peace of mind that their data remains consistent across all devices.

This desktop application serves as the primary interface for agency administrators, supervisors, and office staff to manage guard deployments, track attendance, schedule shifts, report incidents, and generate comprehensive reports. The intuitive user interface minimizes training time while the powerful backend ensures enterprise-grade reliability and performance.

## Features

### Core Management Features

The Securitify Desktop application encompasses a comprehensive suite of management tools that cover every aspect of security agency operations. The Guards Management module enables administrators to maintain detailed records of all security personnel, including personal information, certifications, training records, and performance history. The system supports profile photos, document attachments, and verification workflows that ensure compliance with regulatory requirements.

Shift Scheduling provides a powerful yet intuitive interface for creating and managing guard rotations across multiple client sites. The visual timeline view allows supervisors to spot coverage gaps instantly, while the drag-and-drop functionality makes reassignments quick and effortless. The system automatically handles complex scheduling rules including mandatory rest periods, overtime limits, and skill-based assignments.

Attendance Tracking integrates seamlessly with the scheduling system to record guard check-ins and check-outs. Geofencing capabilities ensure that attendance is validated against the assigned post location, preventing buddy punching and ghost staffing. Detailed attendance reports can be generated instantly, supporting payroll processing and performance evaluation workflows.

Incident Reporting enables guards and supervisors to document security events in real-time. The multimedia-rich reporting system supports photos, voice notes, and structured forms that guide reporters through the necessary information. Priority levels and escalation workflows ensure that critical incidents receive immediate attention from appropriate personnel.

### Operational Intelligence

The Dashboard serves as the command center for all operational activities, presenting key metrics and real-time indicators that enable informed decision-making. The customizable widget layout allows users to prioritize the information most relevant to their role, while the drill-down capabilities provide instant access to detailed data behind every metric.

Reports Manager provides a flexible reporting engine that generates comprehensive reports on all aspects of agency operations. Users can choose from pre-built report templates or create custom reports using the intuitive query builder. Export capabilities support multiple formats including PDF and Excel, making it easy to share information with clients and stakeholders.

Alerts Manager keeps users informed of critical events that require immediate attention. The intelligent alert routing system ensures that notifications reach the appropriate personnel based on their roles and responsibilities. The alert dashboard provides a centralized view of all active alerts with full filtering and search capabilities.

### System Integration

Server Status monitoring provides real-time visibility into the health of the local server and its connections. The indicator displays connection status, database health, and synchronization state at a glance. Detailed server metrics are available through the settings interface for troubleshooting and optimization purposes.

Sync Status tracking ensures that users always know the state of their data synchronization. The visual indicator shows pending changes, synchronization progress, and any conflicts requiring attention. The automatic background synchronization minimizes manual intervention while ensuring data consistency across all devices.

The built-in Local Server enables full offline functionality by providing a local API endpoint that the application connects to. This embedded server handles all database operations, authentication, and business logic when operating offline. The Server Manager component provides administrative controls for starting, stopping, and configuring the local server instance.

## Architecture

### System Overview

The Securitify Desktop application follows a sophisticated architecture that combines the best practices from both desktop application development and modern web technology stacks. At its core, the application uses Electron to provide a native desktop environment while leveraging React for the user interface and TypeScript for type-safe code development. This architecture delivers the performance and capabilities expected from native applications with the development velocity and ecosystem support of web technologies.

The application employs a multi-process architecture inherited from Electron, with distinct main and renderer processes communicating through a secure Inter-Process Communication (IPC) channel. The main process, running in Node.js, handles system-level operations including file system access, native menus, window management, and the embedded local server. The renderer process, powered by React, provides the user interface and runs in a sandboxed environment for security. This separation of concerns ensures that sensitive operations are properly controlled while maintaining a responsive user interface.

### Offline-First Data Strategy

The offline-first architecture is the defining characteristic of the Securitify Desktop application. All data is stored locally using Better-SQLite3, a high-performance embedded database that provides ACID-compliant storage with excellent performance characteristics. This local database serves as the system of record during offline operation, eliminating dependency on network connectivity for any application function.

The synchronization engine operates as a background service that monitors network status and automatically synchronizes data with the central server when connectivity is available. The engine implements a sophisticated conflict resolution strategy that prioritizes data integrity while providing sensible defaults for common conflict scenarios. All changes are tracked in a local transaction log that enables precise replication of changes to the central server.

Data synchronization occurs incrementally, with only changed records being transmitted to minimize bandwidth usage and synchronization time. The engine supports compression and delta encoding to further optimize data transfer. For scenarios where bandwidth is limited, users can configure synchronization to occur manually, providing full control over when and how data is transmitted.

### IPC Communication

The desktop shell communicates with the main process via IPC channels that enable secure communication between the renderer and main processes. The following channels are used for main process to renderer communication: `server-status-changed` broadcasts server status updates whenever the local server starts or stops, `theme-changed` notifies the renderer when the application theme is modified by the user.

Renderer to main process channels include: `window-minimize`, `window-maximize`, and `window-close` for window control operations, `server-start` and `server-stop` for managing the embedded server lifecycle, and `server-get-status` for querying the current server state. The preload script exposes these APIs safely through the contextBridge to prevent security vulnerabilities while maintaining functionality.

### Project Structure

```
securitify-desktop/
├── README.md                      # This documentation file
├── package.json                   # NPM package configuration
├── tsconfig.json                  # TypeScript configuration
├── electron-builder.config.js     # Electron Builder configuration
├── src/
│   ├── main/
│   │   ├── index.ts               # Electron main process entry point
│   │   ├── server-manager.ts      # Local server management
│   │   └── tray.ts                # System tray integration
│   ├── preload/
│   │   └── index.ts               # IPC bridge scripts
│   ├── renderer/
│   │   ├── index.tsx              # React application entry point
│   │   ├── App.tsx                # Root React component
│   │   ├── components/
│   │   │   ├── AlertsManager.tsx          # Alerts management interface
│   │   │   ├── AttendanceManager.tsx      # Attendance tracking interface
│   │   │   ├── ConnectionIndicator.tsx    # Network status indicator
│   │   │   ├── Dashboard.tsx              # Main dashboard view
│   │   │   ├── GuardsManager.tsx          # Guards management module
│   │   │   ├── IncidentsManager.tsx       # Incident reporting interface
│   │   │   ├── ReportsManager.tsx         # Reports generation interface
│   │   │   ├── ServerStatus.tsx           # Server status display
│   │   │   ├── SettingsManager.tsx        # Application settings
│   │   │   ├── ShiftsManager.tsx          # Shift scheduling interface
│   │   │   ├── Sidebar.tsx                # Navigation sidebar
│   │   │   ├── SyncStatus.tsx             # Synchronization status indicator
│   │   │   └── WindowControls.tsx         # Window control buttons
│   │   ├── hooks/
│   │   │   └── useService.ts              # Custom service hook
│   │   └── styles/
│   │       └── index.css                  # Global application styles
```

## Installation

### Prerequisites

Before installing Securitify Desktop, ensure that your system meets the following requirements. The application requires Node.js version 18.0.0 or higher to be installed on your system. You can verify your Node.js installation by running `node --version` in your terminal. For Windows users, Node.js can be downloaded from the official website, while macOS and Linux users may prefer to use package managers such as Homebrew or their system's package manager.

The application has been tested on Windows 10 and Windows 11, macOS 11 (Big Sur) and later versions, and modern Linux distributions including Ubuntu 20.04 LTS, Fedora 35, and Debian 11. While the application may function on older operating system versions, these are the officially supported platforms for production use.

A minimum of 4GB RAM is recommended for smooth operation, though 8GB is preferred for optimal performance when working with large datasets. The application requires approximately 500MB of disk space for the base installation, with additional space needed for local data storage which varies based on usage patterns.

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/jitenkr2030/securitify.git
   cd securitify
   ```

2. **Install dependencies**
   ```bash
   cd securitify-desktop
   npm install
   ```

3. **Start the server** (in a separate terminal)
   ```bash
   cd securitify-server
   npm run dev
   ```

4. **Start the desktop application**
   ```bash
   cd securitify-desktop
   npm run dev
   ```

The desktop application will open automatically, typically at `http://localhost:5173` in development mode.

### Monorepo Installation

When working within the Securitify monorepo, the recommended approach is to install all dependencies from the workspace root:

```bash
cd /workspace
npm install --legacy-peer-deps
```

This approach ensures that all packages share a common dependency tree and that workspace links are properly established. Individual packages can then be developed independently using the workspace scripts defined in the root package.json.

## Development

### Starting Development Mode

To start the application in development mode with hot module replacement enabled, run the following command from the project directory. Development mode provides fast refresh capabilities that preserve application state while updating code changes, significantly speeding up the development cycle.

```bash
npm run dev
```

This command starts the Electron application with the development tools enabled. The main process runs with full error logging and the renderer process connects to the React development server for hot module replacement. Changes to TypeScript files in either the main or renderer process will trigger automatic recompilation and refresh.

When the development server is running, you can access additional development tools including the React Developer Tools extension and the Electron DevTools. These tools are invaluable for debugging React component hierarchies, inspecting application state, and profiling performance.

### Development Features

The desktop shell runs in development mode with several enhanced capabilities. Hot Module Replacement enables instant updates to the renderer process without restarting the application, preserving application state across changes. Developer tools open by default, allowing immediate access to browser developer tools for debugging the renderer process. Debug logging is enabled throughout the application, providing detailed information about IPC communications, server operations, and data synchronization.

### Running Tests

The application includes a comprehensive test suite that covers both unit tests for individual components and integration tests for critical workflows. Execute the test suite using the following command:

```bash
npm test
```

For development purposes, you can run tests in watch mode which automatically reruns tests when files change:

```bash
npm run test:watch
```

### Linting and Formatting

Code quality is maintained through ESLint for TypeScript and Prettier for code formatting. Run the linter to identify potential issues in your code:

```bash
npm run lint
```

To automatically fix formatting issues, run:

```bash
npm run lint:fix
```

## Building for Production

### Quick Build

To build the application for production deployment, use the build command that compiles TypeScript and creates distribution packages for your target platforms. The Electron Builder tool handles all aspects of package creation including code signing for macOS and creating installers for each platform.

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

### Production Build with Installer

```bash
# Build for all platforms
npm run build:all
```

### Build Configuration

Edit `electron-builder.config.js` to customize the build output. Configuration options include application ID and name, icon paths for different platforms, publisher information for code signing, and installer options specific to each target platform.

## Usage Guide

### Dashboard Overview

Upon launching the application, users are presented with the main dashboard that provides an at-a-glance view of critical operational metrics. The dashboard is organized into configurable widgets that display key performance indicators including active guards on duty, incidents reported today, attendance compliance rate, and pending synchronization items.

The sidebar navigation provides quick access to all major modules of the application. Each navigation item includes a badge indicating the number of items requiring attention, such as pending alerts or unsynced changes. Users can customize the dashboard layout by rearranging widgets and showing or hiding specific metrics based on their role and preferences.

### Managing Guards

The Guards Manager provides comprehensive functionality for managing the security personnel within your agency. To add a new guard, click the Add Guard button and fill in the required information including personal details, contact information, and certifications. The system supports uploading profile photographs and attaching documents such as identification cards, training certificates, and background check results.

Guard profiles include detailed employment history, performance evaluations, and training records. Supervisors can track guard certifications and receive alerts when certifications are approaching expiration. The scheduling interface enables quick assignment of guards to posts based on their skills, certifications, and availability.

### Scheduling Shifts

The Shift Manager provides visual scheduling capabilities that make it easy to create and manage guard rotations. The timeline view displays all scheduled shifts across all posts, with color coding indicating shift status and guard assignments. Drag-and-drop functionality enables quick reassignments while the system validates that all scheduling constraints are satisfied.

To create a new shift schedule, navigate to the Shifts section and click Create Schedule. Define the schedule parameters including the date range, posts to be covered, and any special requirements. The system can auto-fill assignments based on guard availability, skills, and proximity to the assigned post.

### Recording Attendance

Attendance is recorded through the Attendance Manager, which integrates with the scheduling system to validate that guards are checking in at their assigned locations. Guards can check in using the mobile application or through the desktop interface when working from the office. The geofencing feature validates that attendance is recorded from within the designated post boundaries.

The attendance dashboard displays real-time compliance metrics including early arrivals, on-time arrivals, late arrivals, and absences. Detailed reports can be generated to support payroll processing and to identify patterns that may require intervention, such as repeated tardiness.

### Reporting Incidents

Incidents are reported through the Incidents Manager, which provides a structured form for documenting security events. Reports can include multimedia attachments such as photographs, voice notes, and supporting documents. The incident severity level determines the escalation workflow, with high-severity incidents immediately notifying supervisors and management.

All reported incidents are tracked through their lifecycle from initial report through investigation to resolution. The incident dashboard provides filters by severity, status, date range, and location to help users find relevant incidents quickly. Comprehensive incident reports can be generated for client communications and regulatory compliance.

### Synchronization

The Sync Status indicator in the application header shows the current synchronization state at a glance. A green indicator with a checkmark indicates that all data is synchronized with the central server. A yellow indicator with a sync icon indicates pending changes waiting to be synchronized. A red indicator with an error icon indicates a synchronization error that requires attention.

Synchronization occurs automatically when network connectivity is available. Users can manually trigger synchronization by clicking the sync icon or by accessing the Sync settings page. The synchronization log provides detailed information about each sync operation, including the number of records synchronized and any conflicts encountered.

## Configuration

### Application Settings

The Settings Manager provides access to all application configuration options. Settings are organized into logical categories including General, Server, Sync, Notifications, and Advanced. Changes to settings take effect immediately or require a restart depending on the specific setting.

General settings include application theme selection, language preferences, date and time format, and default measurement units. Server settings configure the local server port, database location, and connection timeouts. Sync settings control synchronization behavior including automatic sync intervals, data transfer limits, and conflict resolution preferences.

### Environment Variables

The following environment variables can be used to configure the application:

| Variable | Description | Default |
|----------|-------------|---------|
| `SECURITIFY_PORT` | Local server port | 3000 |
| `SECURITIFY_DB_PATH` | Path to SQLite database | `./data/securitify.db` |
| `SECURITIFY_API_URL` | Central server URL | `http://localhost:4000` |
| `SECURITIFY_LOG_LEVEL` | Logging verbosity | `info` |
| `SECURITIFY_OFFLINE_ENABLED` | Enable offline mode | `true` |
| `SECURITIFY_AUTO_SYNC` | Enable automatic sync | `true` |

### Tray Configuration

The application integrates with the system tray for quick access to status information and common actions. The tray icon displays notification badges for pending alerts and sync items requiring attention. Right-clicking the tray icon provides a context menu with options to open the application, check sync status, and exit.

## Dependencies

### Production Dependencies

- **electron**: Desktop application framework
- **react**: UI library
- **react-dom**: React DOM renderer
- **@tanstack/react-query**: Data fetching and caching
- **better-sqlite3**: Embedded SQLite database for offline storage

### Development Dependencies

- **typescript**: TypeScript compiler
- **vite**: Build tool and development server
- **electron-builder**: Application packaging and distribution
- **eslint**: Code linting
- **prettier**: Code formatting

## Troubleshooting

### Server Won't Start

If the embedded server fails to start, check if the configured port (default 3000) is already in use by another application. Verify that the server package has been built by running `cd securitify-server && npm run build`. Review the terminal output for specific error messages that may indicate permission issues or missing dependencies.

### Blank Screen

When the application displays a blank screen, open developer tools by pressing F12 to check for JavaScript errors in the console. Common causes include failed module imports, TypeScript compilation errors, or the server not running. Verify that the server is accessible and that the API endpoint URL is correctly configured.

### Build Failures

If production builds fail, first ensure all dependencies are installed by running `npm install`. Clear the Vite cache by removing the `node_modules/.vite` directory. Verify that your Node.js version meets the minimum requirement of 18.0.0. For platform-specific build issues, ensure you have the necessary system dependencies installed for that platform.

### Database Issues

Database locked errors occur when the application attempts to access the database while another process is using it. This typically happens when multiple instances of the application are running simultaneously. Ensure that only one instance of the application is running and try again.

### Synchronization Failures

Synchronization failures can result from network connectivity issues, authentication problems, or server-side errors. First verify that your internet connection is working and that you can access the central server URL through a browser. Check the synchronization log in the application settings for detailed error information. If authentication is failing, verify that your credentials are correct and that your account has permission to synchronize data.

### Performance Issues

If the application is running slowly, check the system requirements to ensure your machine meets the minimum specifications. Large databases can impact performance, and periodic database maintenance may be necessary. The application includes a database optimization feature accessible through the Settings menu.

## Contributing

Contributions to Securitify are welcome and appreciated. Before submitting pull requests, please review the contributing guidelines in the main project repository. All contributions should follow the coding standards established in the project and include appropriate test coverage.

To contribute, fork the repository, create a feature branch, implement your changes, and submit a pull request for review. The project maintainers will provide feedback and work with you to merge your contributions into the main codebase.

## License

Securitify Desktop is licensed under the MIT License. See the LICENSE file in the project repository for full license details.

## Acknowledgments

We would like to thank the open source community for the excellent tools and libraries that make this project possible, including Electron, React, TypeScript, and the many other dependencies that power this application.
