# Securitify Web Repository (Legacy Repository)

> **⚠️ DEPRECATED: This repository is no longer actively maintained for new development.**
>
> **For current development, please use the new monorepo structure at `/workspace/securitify-web` which contains the same Next.js web application in a properly configured workspace package.**

## Overview

This directory contains the original Securitify web application repository, which served as the primary web interface for the Securitify platform. It includes the complete Next.js administration dashboard with all features for security agency management through a web browser.

The code in this directory is preserved for historical reference and for any teams still running legacy deployments based on this repository structure. However, all active development has migrated to the new monorepo structure where the web application is properly integrated with the desktop, mobile, and server packages.

## Why This Was Deprecated

This repository was deprecated in favor of the new monorepo structure for several important reasons:

The original repository was a standalone Next.js application that duplicated type definitions and utilities that existed in other repositories. When changes were made to entity structures, developers had to manually update multiple repositories, leading to synchronization issues and runtime errors. The new monorepo structure eliminates this duplication by centralizing shared code in the `securitify-shared` package.

The standalone repository made it difficult to coordinate releases across the platform. Features that required changes to both the server API and the web client had to be developed, tested, and deployed as separate releases. The new monorepo structure enables coordinated releases where all packages are versioned and released together.

Build and deployment processes were fragmented across multiple repositories, requiring separate CI/CD pipelines for each component. The new monorepo structure provides a unified build system that can compile and test all packages together, catching integration issues earlier in the development cycle.

## Migration Guide

### If You Are Maintaining Legacy Deployments

If your organization is currently running deployments based on this repository structure, you have several options:

The recommended approach is to migrate to the new monorepo structure at `/workspace/securitify-web`. This provides access to all current features, security updates, and performance improvements. The migration process involves exporting your database, configuring the new environment variables, and redeploying with your existing data.

The new structure provides several advantages over this legacy repository:

- Types and schemas are shared with other packages, ensuring consistency
- Changes to the server API are immediately reflected in type checking
- The package is properly integrated with the monorepo build system
- Dependencies are managed at the workspace level for consistency

If migration is not immediately feasible, you can continue using this repository for the short term. However, be aware that no security patches or feature updates will be provided. This repository is effectively in maintenance-only mode for existing deployments.

### For New Development

All new development should use the new monorepo structure at `/workspace/securitify-web`. To set up the development environment:

```bash
cd /workspace
npm install --legacy-peer-deps
cd securitify-web
npm run dev
```

The web application will be available at `http://localhost:3000` with hot module replacement for rapid development.

## Original Documentation

The following sections contain the original README content from this repository for historical reference.

---

### Original Overview

Securitify is a comprehensive security guard management system built with modern web technologies, featuring real-time location tracking, attendance management, geofencing, alert systems, and multi-tenant support.

### Original Core Features

- **Real-time Location Tracking**: GPS-based monitoring of security guards with live map visualization
- **Geofencing**: Create and manage virtual boundaries with automated breach alerts
- **Attendance Management**: Automated check-in/checkout with facial recognition and GPS verification
- **Alert System**: Real-time notifications for security events, emergencies, and system alerts
- **Multi-tenant Architecture**: Support for multiple organizations with complete data isolation
- **Mobile App Support**: Native mobile applications with offline data synchronization

### Original Advanced Features

- **Document Management**: Centralized storage for licenses, certificates, and compliance documents
- **Billing & Subscriptions**: Stripe-powered subscription management with multiple pricing tiers
- **Guard Scheduling**: Advanced scheduling system with shift management and coverage monitoring
- **Reporting & Analytics**: Comprehensive reports and dashboards for operations insights
- **PSARA Compliance**: Built-in compliance with Private Security Agencies Regulation Act (India)
- **Health & Safety Monitoring**: Wellness checks and health record management

### Original Technology Stack

#### Frontend

- **Framework**: Next.js 15 with App Router
- **Language**: TypeScript
- **Styling**: Tailwind CSS with shadcn/ui components
- **State Management**: Zustand, TanStack Query
- **Real-time**: Socket.io Client
- **Authentication**: NextAuth.js

#### Backend

- **Runtime**: Node.js 18+
- **Framework**: Next.js API Routes
- **Database**: Prisma ORM with SQLite/PostgreSQL
- **Authentication**: NextAuth.js
- **Real-time**: Socket.io
- **Caching**: Memory cache (development), Redis (production)

#### Infrastructure

- **Deployment**: Vercel (recommended), Docker containers
- **Database**: SQLite (development), PostgreSQL (production)
- **Storage**: Local (development), AWS S3 (production)
- **Payment Processing**: Stripe
- **Email Service**: SMTP/Third-party integration
- **SMS Service**: Twilio integration

### Original Project Structure

The project follows a well-organized structure for maintainability and scalability:

```
securitify-repo/
├── src/
│   ├── app/                      # Next.js App Router pages
│   ├── components/               # React components
│   ├── contexts/                 # React contexts
│   ├── hooks/                    # Custom React hooks
│   ├── lib/                      # Utility libraries
│   ├── middleware/               # Next.js middleware
│   └── types/                    # TypeScript types
├── prisma/                       # Database schema
├── public/                       # Static assets
├── scripts/                      # Utility scripts
├── docs/                         # Documentation
└── tests/                        # Test files
```

### Key Application Features

#### Guard Management

- Complete guard profiles with photos and contact information
- License and certification tracking with expiry alerts
- Attendance monitoring with multiple verification methods
- Performance evaluation and reporting
- Equipment management and assignment

#### Location and Geofencing

- Real-time GPS tracking with configurable update intervals
- Circular and polygonal geofence creation
- Automated breach alerts with escalation rules
- Location history and trail visualization
- Battery level monitoring

#### Alert System

- Multiple alert types (geofence, emergency, system, schedule)
- Configurable severity levels and notification channels
- Alert acknowledgment and resolution workflows
- Escalation rules and automated procedures
- Alert analytics and reporting

#### Billing and Subscriptions

- Three-tier subscription model (Basic, Professional, Enterprise)
- Stripe integration for secure payment processing
- Usage monitoring and overage handling
- Automated invoicing and receipt generation
- Subscription management and upgrades/downgrades

### Documentation Resources

This repository includes extensive documentation in the `docs/` directory:

- **API Documentation**: Complete API reference in `docs/api/`
- **Deployment Guide**: Production deployment instructions in `docs/deployment/`
- **Developer Guides**: Getting started and best practices in `docs/guides/`
- **Development Guide**: Project structure documentation in `docs/development/`

These documentation resources are being migrated to the new monorepo structure.

### Guides and How-Tos

The `docs/guides/` directory contains practical guidance for common tasks:

- **BUILD_FIXES.md**: Solutions for common build issues
- **LOCAL_BUILD_FIXES.md**: Development environment troubleshooting
- **PRODUCTION_FIXES.md**: Production deployment solutions
- **VERCEL_DEPLOYMENT.md**: Vercel platform deployment guide
- **SECRETS_SETUP.md**: Environment variable configuration
- **GITHUB_SETUP.md**: Repository and CI/CD configuration

### API Documentation

The API is documented using OpenAPI specification in `docs/api/openapi.yaml`. This specification can be imported into tools like Swagger UI, Postman, or Redoc for interactive API documentation.

### Component Library

This application uses shadcn/ui components which are installed and configured in the `components/ui/` directory. The components are built on Radix UI primitives and styled with Tailwind CSS.

### State Management

The application uses multiple state management approaches:

- **Zustand**: Global client state for user preferences, UI state, and theme
- **TanStack Query**: Server state with caching, invalidation, and synchronization
- **React Context**: Component-scoped state for localized features

### Authentication

Authentication is handled through NextAuth.js with JWT-based sessions. The authentication configuration is in `src/lib/auth/config.ts`. Multiple authentication providers can be configured including credentials, email, and OAuth providers.

### Real-Time Updates

Real-time updates use Socket.io client configured in `src/lib/socket.ts`. The connection handles authentication, reconnection, and event routing for live features like alerts and location updates.

### Testing

Testing is configured with Jest and React Testing Library. Test files are located in `__tests__/` directories alongside the code they test. Run tests with `npm test` and generate coverage reports with `npm run test:coverage`.

## Getting Help

For organizations requiring assistance with migration from this legacy structure to the new monorepo:

- Review the new monorepo documentation at `/workspace/MONOREPO_SETUP.md`
- Consult the README in `/workspace/securitify-web/` for package-specific guidance
- Contact the development team for enterprise migration support

## License

This project is licensed under the MIT License. See the LICENSE file in the project repository for full license details.

## Acknowledgments

This project was built using several excellent open-source technologies:

- Next.js team for the excellent React framework
- Prisma team for the modern database ORM
- Stripe for payment processing integration
- All contributors and community members
- Security agencies that provided valuable feedback and requirements

---

**Securitify** - Modern security management for the digital age.
