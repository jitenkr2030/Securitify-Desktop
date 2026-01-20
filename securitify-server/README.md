# Securitify Server

**Express.js API Server with Offline Sync, Real-Time Communication, and Enterprise Features**

[![Node.js](https://img.shields.io/badge/Node.js-18+-green)](https://nodejs.org/)
[![Express.js](https://img.shields.io/badge/Express.js-4.18-blue)](https://expressjs.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-blue)](https://www.typescriptlang.org/)
[![License](https://img.shields.io/badge/License-MIT-green)](LICENSE)

## Overview

Securitify Server is the central API backend that powers the entire Securitify platform. This Express.js application provides a comprehensive REST API for security agency management, implements sophisticated offline synchronization logic for mobile and desktop clients, delivers real-time updates through Socket.io, and handles all business logic for guards, shifts, incidents, alerts, and organizational management.

The server architecture is designed for reliability, scalability, and offline-first operation. It serves as the single source of truth for all organizational data while gracefully handling scenarios where clients operate offline for extended periods. When clients reconnect, the server intelligently merges changes using a sophisticated conflict resolution strategy that prioritizes data integrity while respecting client intent.

The platform supports multi-tenant architecture, enabling multiple security agencies to operate on a single infrastructure with complete data isolation. Each tenant has dedicated database resources, separate authentication systems, and independent configuration options. This architecture reduces operational overhead while maintaining the security and privacy required for sensitive security operations data.

## Features

### Core API Capabilities

The server implements a comprehensive REST API covering all aspects of security agency operations. Guard Management endpoints enable CRUD operations on guard profiles including personal information, certifications, training records, and employment history. The API supports bulk operations for efficient data import and batch updates during synchronization.

Shift Scheduling endpoints provide complete shift lifecycle management including creation, modification, cancellation, and assignment. The scheduling system implements sophisticated conflict detection to prevent overlapping assignments and ensures compliance with labor regulations regarding rest periods and maximum working hours.

Incident Management endpoints handle the complete incident lifecycle from initial report through investigation to resolution. The API supports multimedia attachments, hierarchical categorization, severity levels, and automated escalation workflows. Integration with the notification system ensures that relevant stakeholders receive timely alerts for high-priority incidents.

Attendance Tracking endpoints record and manage guard attendance including check-in, check-out, and absence tracking. The API validates attendance against scheduled shifts and geofence boundaries, flagging discrepancies for supervisor review. Comprehensive attendance reports can be generated for payroll processing and compliance documentation.

### Real-Time Communication

Socket.io integration enables bidirectional real-time communication between the server and connected clients. The server maintains persistent WebSocket connections for desktop clients and mobile applications, delivering instant updates for critical events including new incidents, schedule changes, and alert notifications.

The collaboration namespace supports concurrent editing scenarios where multiple supervisors work on the same data. Cursor tracking and field locking mechanisms prevent conflicting modifications while maintaining a responsive user experience. Real-time presence indicators show which users are currently viewing or editing specific resources.

Event broadcasting enables the server to push notifications to all connected clients simultaneously. Emergency alerts, system announcements, and schedule changes can be broadcast instantly to ensure rapid dissemination of critical information across the organization.

### Offline Synchronization

The synchronization system implements a sophisticated conflict-free replicated data type (CRDT) approach for offline-first operation. Each client maintains a local replica of relevant data and tracks all modifications in a transaction log. When connectivity is restored, clients submit their transaction logs to the server for reconciliation.

The server processes incoming sync requests using operational transformation to integrate changes from multiple sources. Conflicting modifications are detected automatically and resolved using configurable strategies that prioritize recent changes, server authority, or manual review. The sync engine supports partial synchronization for bandwidth-constrained environments.

Sync endpoints provide comprehensive status information including pending changes, conflict count, and last synchronization timestamp. Clients can query sync status to determine whether their local data is current and identify items requiring attention.

### Security and Authentication

The authentication system implements industry-standard security practices including JWT token-based authentication, secure password hashing with bcrypt, and comprehensive input validation with Zod schemas. The API supports role-based access control (RBAC) with granular permissions for different user roles.

Rate limiting protects the API from abuse and ensures fair resource allocation across tenants. Configurable limits apply per-tenant and per-user, with graduated throttling for exceeding thresholds. Security headers are applied through Helmet.js middleware to protect against common web vulnerabilities.

CORS configuration ensures that only authorized origins can access the API. The server validates Origin headers against a configurable whitelist and rejects requests from unauthorized sources. This protection prevents cross-origin attacks and ensures that API access occurs only through approved channels.

## Architecture

### Technology Stack

Securitify Server is built on Node.js 18+ using Express.js 4.18 as the web framework. TypeScript 5.0+ provides type safety throughout the codebase, reducing runtime errors and improving developer productivity. Prisma ORM manages database operations with support for SQLite during development and PostgreSQL for production deployments.

Socket.io 4.7 handles real-time communication with automatic reconnection and fallback mechanisms. The caching layer uses Redis in production for high-performance data retrieval and rate limiting storage. The Winston logging library provides structured logging with multiple transport options and log levels.

Circuit breaker patterns implemented with Opossum protect the system from cascading failures when external services become unavailable. The circuit breaker monitors request success rates and temporarily disables problematic integrations to prevent system degradation.

### Project Structure

```
securitify-server/
├── README.md                      # This documentation file
├── package.json                   # NPM package configuration
├── tsconfig.json                  # TypeScript configuration
├── vitest.config.ts               # Vitest test configuration
├── prisma/
│   ├── schema.prisma              # Database schema definition
│   └── seed.ts                    # Database seeding script
├── src/
│   ├── index.ts                   # Application entry point
│   ├── app.ts                     # Express application setup
│   ├── socket.ts                  # Socket.io configuration
│   ├── controllers/
│   │   ├── analyticsController.ts  # Analytics and reporting endpoints
│   │   ├── mapController.ts        # Map and location endpoints
│   │   └── reportController.ts     # Report generation endpoints
│   ├── middleware/
│   │   ├── auth.ts                 # Authentication middleware
│   │   ├── error.ts                # Error handling middleware
│   │   └── security.ts             # Security headers middleware
│   ├── routes/
│   │   ├── alerts.ts               # Alert management routes
│   │   ├── analytics.ts            # Analytics routes
│   │   ├── attendance.ts           # Attendance tracking routes
│   │   ├── auth.ts                 # Authentication routes
│   │   ├── dashboard.ts            # Dashboard data routes
│   │   ├── devices.ts              # Device management routes
│   │   ├── guards.ts               # Guard management routes
│   │   ├── incidents.ts            # Incident management routes
│   │   ├── locations.ts            # Location management routes
│   │   ├── maps.ts                 # Map visualization routes
│   │   ├── posts.ts                # Post management routes
│   │   ├── reports.ts              # Report generation routes
│   │   ├── shifts.ts               # Shift scheduling routes
│   │   └── sync.ts                 # Synchronization routes
│   ├── services/
│   │   ├── excel-generator.ts      # Excel report generation
│   │   └── pdf-generator.ts        # PDF report generation
│   ├── socket/
│   │   ├── collaboration.ts        # Real-time collaboration
│   │   └── index.ts                # Socket namespace setup
│   ├── lib/
│   │   ├── db.ts                   # Database connection
│   │   └── db-optimization.ts      # Query optimization utilities
│   └── utils/
│       ├── cache.ts                # Caching utilities
│       ├── circuitBreaker.ts       # Circuit breaker pattern
│       └── logger.ts               # Logging configuration
└── test/
    ├── setup.ts                    # Test configuration
    └── routes/
        ├── auth.test.ts            # Authentication tests
        ├── guards.test.ts          # Guard management tests
        └── incidents.test.ts       # Incident management tests
```

### API Design Principles

The API follows RESTful design principles with consistent URL structures and HTTP method usage. Resources are identified by nouns in URL paths, and standard HTTP methods (GET, POST, PUT, PATCH, DELETE) perform corresponding operations. Pagination uses cursor-based navigation for consistent results with large datasets.

Response formats follow a consistent envelope structure with data, meta, and error fields. The meta field includes pagination information, timing metrics, and request identifiers for debugging. Error responses include detailed error codes, messages, and resolution guidance.

Input validation occurs at multiple layers including Zod schema validation, business rule validation, and database constraint validation. Validation errors return detailed field-level messages that enable clients to present helpful feedback to users.

### Database Schema

The Prisma schema defines comprehensive data models for all platform entities. The Guard model stores personal information, contact details, certifications, and employment status. The Shift model manages scheduled work periods with assignment tracking and coverage validation.

The Incident model captures security events with category, severity, location, and multimedia attachments. The Alert model implements notification tracking with delivery status and acknowledgment workflows. Location models define client sites, posts, and geofence boundaries for attendance validation.

Tenant isolation is implemented at the database level with tenant ID foreign keys on all multi-tenant entities. Row-level security policies in PostgreSQL ensure that queries automatically filter to the authenticated tenant's data. This architecture prevents data leakage between tenants even in case of application-level bugs.

## Installation

### Prerequisites

The server requires Node.js 18.0.0 or higher and npm 9.0 or higher. For production deployments, PostgreSQL 14 or higher is required as the database backend. Redis 6.0 or higher is recommended for caching and session storage. Git is required for cloning the repository and managing dependencies.

### Development Setup

1. Clone the repository
   ```bash
   git clone https://github.com/jitenkr2030/securitify.git
   cd securitify
   ```

2. Install dependencies
   ```bash
   cd securitify-server
   npm install
   ```

3. Configure environment
   ```bash
   cp .env.example .env
   ```
   
   Edit `.env` with your configuration:
   ```env
   # Server Configuration
   PORT=4000
   NODE_ENV=development
   
   # Database
   DATABASE_URL="postgresql://user:password@localhost:5432/securitify"
   
   # JWT
   JWT_SECRET=your-jwt-secret-key
   JWT_EXPIRES_IN=7d
   
   # Redis
   REDIS_URL=redis://localhost:6379
   
   # File Upload
   UPLOAD_DIR=./uploads
   MAX_FILE_SIZE=10485760
   ```

4. Initialize database
   ```bash
   npm run db:generate
   npm run db:push
   npm run db:seed
   ```

5. Start development server
   ```bash
   npm run dev
   ```

### Monorepo Installation

When working within the Securitify monorepo, install dependencies from the workspace root:

```bash
cd /workspace
npm install --legacy-peer-deps
```

This approach establishes workspace links and ensures consistent dependency versions across all packages. The server package will automatically use the shared package types through the workspace protocol.

## Development

### Development Server

The development server uses tsx for fast TypeScript compilation with hot module replacement:

```bash
npm run dev
```

This command starts the server with nodemon watching for file changes. The server runs on port 4000 by default and enables debug logging for troubleshooting. The Socket.io server initializes alongside the REST API for real-time communication.

### Database Operations

Generate the Prisma client after schema changes:

```bash
npm run db:generate
```

Push schema changes to the database:

```bash
npm run db:push
```

Run database migrations for incremental schema updates:

```bash
npm run db:migrate
```

Seed the database with initial test data:

```bash
npm run db:seed
```

Open Prisma Studio for interactive database exploration:

```bash
npm run db:studio
```

### Testing

Run the test suite with Vitest:

```bash
npm test
```

Run tests in watch mode during development:

```bash
npm run test:watch
```

Generate test coverage reports:

```bash
npm run test:coverage
```

### Linting

Check code quality with ESLint:

```bash
npm run lint
```

Auto-fix linting issues:

```bash
npm run lint:fix
```

## Building for Production

### Production Build

Compile TypeScript and prepare for deployment:

```bash
npm run build
```

The build output is placed in the `dist` directory with compiled JavaScript files and assets. The build process generates type declarations for the API surface and creates optimized bundles.

### Docker Deployment

Build the Docker image:

```bash
docker build -t securitify-server:latest .
```

Run the container:

```bash
docker run -p 4000:4000 --env-file .env securitify-server:latest
```

The Docker configuration includes multi-stage builds for minimal image size and proper signal handling for graceful shutdown.

### Environment Configuration

Configure production environment variables:

```env
# Server
NODE_ENV=production
PORT=4000
CLUSTER_MODE=true

# Database
DATABASE_URL="postgresql://user:password@host:5432/securitify"

# Redis
REDIS_URL=redis://redis-host:6379

# Security
JWT_SECRET=production-jwt-secret-min-32-chars
CORS_ORIGIN=https://your-domain.com

# Logging
LOG_LEVEL=info
LOG_FILE_PATH=/var/log/securitify
```

## API Endpoints

### Authentication

The authentication module handles user login, logout, and session management. The login endpoint accepts credentials and returns a JWT access token along with a refresh token. Subsequent requests include the access token in the Authorization header for authentication.

Token refresh endpoints allow clients to obtain new access tokens without re-authentication. Refresh tokens have longer expiration periods and can be revoked to invalidate sessions. The system tracks token usage to prevent replay attacks and unauthorized token reuse.

### Guards Management

Guard endpoints provide complete CRUD operations for guard profiles. The list endpoint supports filtering by status, certification expiry, and assignment status. The detail endpoint includes related data including current shift, recent incidents, and attendance history.

Guard creation requires validation of personal information, contact details, and initial employment data. The API supports bulk import through CSV upload for initial data migration. Guard updates trigger notifications to connected clients for real-time synchronization.

### Shift Scheduling

Shift endpoints manage the complete shift lifecycle including creation, assignment, modification, and cancellation. The scheduling algorithm validates that guard assignments comply with labor regulations including maximum shift duration and minimum rest periods between shifts.

Shift conflicts are detected automatically and flagged for supervisor review. The API provides coverage reports showing guard availability across all locations and time periods. Overlapping assignments trigger alerts to prevent scheduling errors.

### Incident Reporting

Incident endpoints handle security event documentation including initial report, investigation updates, and resolution. The API supports multimedia uploads for photos, documents, and voice recordings related to incidents. Incident severity levels determine notification routing and escalation workflows.

Incident queries support filtering by type, severity, status, location, and date range. The API generates incident statistics for operational reporting and trend analysis. Historical incident data informs predictive analytics for resource allocation optimization.

### Attendance Tracking

Attendance endpoints record and manage guard check-in and check-out events. The API validates attendance against scheduled shifts and geofence boundaries configured for each post. GPS coordinates captured during check-in are stored for compliance documentation.

Attendance reports provide daily, weekly, and monthly summaries for payroll processing. The API calculates overtime, late arrivals, and early departures based on configured rules. Discrepancies are flagged for supervisor review and manual adjustment.

### Synchronization

Sync endpoints manage the offline synchronization process for mobile and desktop clients. The sync status endpoint returns pending changes, conflict count, and last synchronization timestamp. The sync push endpoint accepts client transaction logs and processes them for server integration.

Conflict resolution endpoints allow clients to review and resolve synchronization conflicts. The API presents conflicting versions and accepts resolution commands that determine which version prevails. Conflict resolution decisions are logged for audit purposes.

## Real-Time Events

### Socket.io Namespaces

The server uses namespaces to separate different types of real-time communication. The default namespace handles authentication and general notifications. The collaboration namespace supports concurrent editing features with presence awareness and cursor tracking.

### Client Events

Clients emit events to communicate with the server and other clients. Authentication events establish identity and subscribe to tenant-specific channels. Location updates transmit GPS coordinates from mobile clients for real-time tracking. Incident events notify connected clients of new reports requiring attention.

### Server Events

The server broadcasts events to connected clients for real-time updates. Alert notifications inform clients of new alerts matching their notification preferences. Shift updates notify guards of schedule changes affecting their assignments. Presence events indicate when users join or leave collaborative sessions.

## Performance Optimization

### Caching Strategy

The server implements multi-level caching for optimal performance. In-memory caching stores frequently accessed reference data like guard lists and location information. Redis caching provides distributed caching for production deployments with multiple server instances.

Cache invalidation occurs through event-driven updates that clear affected cache entries when data changes. The cache-aside pattern ensures that stale data is never served while maintaining high cache hit rates.

### Query Optimization

Database queries are optimized through strategic indexing and query analysis. The Prisma schema includes indexes on frequently filtered and joined columns. Complex queries use pagination and cursor-based navigation to limit result set sizes.

Connection pooling ensures efficient database connection utilization. The server configures appropriate pool sizes based on expected concurrent request volume. Long-running queries are monitored and optimized to prevent resource exhaustion.

### Circuit Breaker

External service integrations are protected by circuit breaker patterns. The circuit breaker monitors request success rates and failure rates for each integration. When failure rates exceed thresholds, the circuit opens and subsequent requests fail fast without attempting the integration.

The circuit breaker transitions through closed, open, and half-open states based on request outcomes. Half-open state allows test requests to determine whether the integration has recovered. Recovery triggers automatic circuit closure and normal operation resumption.

## Monitoring and Logging

### Structured Logging

The Winston logging library provides structured JSON logs with consistent fields for each log entry. Log entries include timestamp, level, message, request ID, tenant ID, and contextual data. Log levels range from error for failures through warn for warnings to debug for detailed troubleshooting information.

Logs are written to files for persistence and can be streamed to external log aggregation services. Production deployments typically forward logs to services like Datadog, CloudWatch, or ELK stack for centralized monitoring and alerting.

### Health Checks

Health check endpoints provide status information for load balancers and monitoring systems. The checks verify database connectivity, Redis connectivity, and disk space availability. Detailed health information includes version, uptime, and resource utilization metrics.

### Metrics Integration

The server exports metrics for Prometheus-based monitoring. Metrics include request counts, response times, error rates, and resource utilization. Custom metrics track business KPIs including active guards, incident counts, and sync synchronization status.

## Troubleshooting

### Database Connection Issues

If database connections fail, verify the DATABASE_URL format and credentials. Check that the PostgreSQL server is running and accepting connections. Review pg_hba.conf for authentication settings and firewall rules.

### Socket.io Connection Problems

Socket connection issues often relate to CORS configuration or network intermediaries. Verify that CORS_ORIGIN includes the client's origin. Check for proxy configurations that might interfere with WebSocket connections. Ensure that load balancers are configured for WebSocket traffic.

### Sync Failures

Sync failures typically indicate authentication token issues or data conflicts. Verify that the client's JWT token is valid and not expired. Check sync logs for specific conflict details and resolution guidance. Review server logs for error messages indicating the failure cause.

### Performance Degradation

Performance issues may result from database query inefficiency or resource constraints. Use EXPLAIN ANALYZE to identify slow queries. Monitor server resource utilization including CPU, memory, and database connections. Consider horizontal scaling for high-load scenarios.

## Contributing

Contributions to Securitify Server are welcome. Before submitting pull requests, ensure that code passes all tests and linting checks. Follow the established code style and add appropriate type annotations. Update documentation and tests for new features.

## License

Securitify Server is licensed under the MIT License. See the LICENSE file in the project repository for full license details.
