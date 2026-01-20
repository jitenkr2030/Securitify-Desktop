# Securitify Shared

**Shared Types, Utilities, and Constants for the Securitify Platform**

[![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-blue)](https://www.typescriptlang.org/)
[![License](https://img.shields.io/badge/License-MIT-green)](LICENSE)

## Overview

Securitify Shared is the central repository for all TypeScript types, interfaces, Zod schemas, utility functions, and constants that are used across multiple packages in the Securitify monorepo. This package enables type safety and code reuse across the desktop, mobile, server, and web applications, ensuring that data structures remain consistent throughout the platform.

The shared package follows the Don't Repeat Yourself (DRY) principle by extracting common code into a single location that all consuming packages reference. This approach eliminates duplication, reduces maintenance burden, and ensures that changes to shared definitions propagate consistently across all dependent packages. When a type definition is updated in the shared package, TypeScript compilation across all packages immediately reflects the change, catching type mismatches before runtime.

Type safety is paramount in a complex system like Securitify where multiple applications share data through APIs and synchronization. The shared package provides the single source of truth for all entity definitions, validation schemas, and type contracts. This architecture prevents the common problem of duplicate type definitions that inevitably diverge over time, leading to runtime errors and debugging challenges.

## Features

### Type Definitions

The shared package exports comprehensive TypeScript interfaces for all platform entities. The Guard interface defines the structure for security personnel records including personal information, contact details, employment status, certification tracking, and performance metrics. These interfaces serve as the contract between the server API and all client applications.

Entity interfaces follow a consistent pattern with relation properties for navigation between related entities. The Shift interface includes guard and location relations, while the Incident interface includes guard, location, and alert relations. This approach enables TypeScript to validate that client code correctly handles all relation paths.

Generic interfaces provide reusable patterns for common operations. The Pagination interface defines the structure for paginated responses including cursor, limit, and total count fields. The ApiResponse interface standardizes API response envelopes with data, meta, and error fields.

### Validation Schemas

Zod schemas provide runtime validation for all input data, ensuring that API requests and client submissions conform to expected formats. The schemas are defined once in the shared package and imported by both the server (for API validation) and client applications (for form validation before submission).

Validation schemas include descriptive error messages that guide users when input validation fails. The messages are internationalized and can be customized for different locales. Field-level validation rules cover length constraints, format patterns, required fields, and custom business rules.

Schemas support both creation and update operations with appropriate optionality. Create schemas require all mandatory fields, while update schemas allow partial updates with all fields optional. This pattern reduces code duplication while maintaining type safety for different operation contexts.

### Utility Functions

Common utility functions for date manipulation, string formatting, and data transformation are exported from the shared package. Date utilities handle timezone conversions between server UTC and client local times, ensuring that shift schedules display correctly regardless of user location.

Validation utilities provide reusable helper functions for common checks such as email format validation, phone number parsing, and password strength assessment. These utilities are used across multiple packages for consistent validation behavior.

Constants define platform-wide values including status codes, role permissions, severity levels, and configuration defaults. Constants ensure that numeric codes and string identifiers remain consistent across all applications, preventing mismatches that could cause synchronization issues.

### Export Structure

The package provides multiple export entry points for optimal tree-shaking and import organization. The main export includes all types, schemas, and utilities. The types export provides only TypeScript interfaces for applications that don't need validation schemas. The utils export provides only utility functions for lightweight usage.

## Architecture

### Project Structure

```
securitify-shared/
├── README.md                      # This documentation file
├── package.json                   # NPM package configuration
├── tsconfig.json                  # TypeScript configuration
├── src/
│   ├── index.ts                   # Main export file
│   ├── types/
│   │   └── index.ts               # TypeScript interfaces
│   └── utils/
│       └── index.ts               # Utility functions
```

### Type Definitions

The types directory contains all TypeScript interfaces organized by domain entity. Each entity gets its own file or section within the index file, with related interfaces grouped together for discoverability. The index.ts file exports all types through named exports for clean imports.

Domain types include Guard, Shift, Incident, Alert, Location, Post, Tenant, User, and Device. Each entity type includes fields for core data, relations to other entities, and audit fields for creation and modification timestamps. Optional fields are clearly marked to distinguish between nullable and required properties.

Enumeration types define discrete value sets for status fields, severity levels, and role types. TypeScript union types represent these enumerations, enabling IDE autocompletion and compile-time validation of allowed values. String literal types are used instead of numeric codes for better readability and debugging.

### Validation Schemas

Zod schemas define validation rules for all input types. Each entity has separate schemas for creation, update, and patch operations. The schemas export both the raw schema for server-side validation and pre-built formatters for client-side use.

Custom Zod refinements implement business logic validation that goes beyond simple type checking. Shift validation ensures that end times are after start times. Guard validation checks that certification expiry dates are in the future. These refinements provide early error detection before database operations.

Schema transformation methods convert between API representations and internal models. Serialization methods remove internal fields from API responses. Deserialization methods parse incoming data and apply default values for optional fields.

### Utility Functions

Date utilities handle conversions between ISO strings, JavaScript Date objects, and display formats. The formatDate function accepts locales and format options for flexible display. The parseDate function handles various input formats including user input strings and API responses.

String utilities provide common transformations including trimming, casing, and truncation. The slugify function converts text to URL-friendly slugs. The truncate function shortens text with ellipsis while preserving word boundaries.

Validation utilities implement reusable validation logic. The isValidEmail function uses regex patterns for format validation. The isStrongPassword function checks complexity requirements. These utilities are used both in Zod schemas and as standalone validators.

## Installation

### Prerequisites

The shared package requires TypeScript 5.0 or higher for proper type inference and export syntax. Consuming packages should use TypeScript with strict mode enabled for full type safety benefits. The package has no runtime dependencies, only peer dependencies on TypeScript and Zod.

### Installation

The shared package is installed automatically when installing workspace dependencies:

```bash
cd /workspace
npm install --legacy-peer-deps
```

Alternatively, install the package directly:

```bash
npm install @securitify/shared
```

### TypeScript Configuration

Consuming packages must configure TypeScript to resolve module imports correctly. The base tsconfig.json includes path aliases that map the import paths to the correct file locations:

```json
{
  "compilerOptions": {
    "paths": {
      "@securitify/shared/*": ["securitify-shared/src/*"]
    }
  }
}
```

### Import Examples

Import types for TypeScript type annotations:

```typescript
import type { Guard, Shift, Incident } from '@securitify/shared';
```

Import Zod schemas for validation:

```typescript
import { guardCreateSchema, shiftUpdateSchema } from '@securitify/shared';
```

Import utility functions:

```typescript
import { formatDate, slugify, isValidEmail } from '@securitify/shared';
```

Import everything from the main export:

```typescript
import * as Shared from '@securitify/shared';
```

## Usage

### TypeScript Interfaces

Use the exported interfaces for type annotations throughout your application:

```typescript
import { Guard, Shift } from '@securitify/shared';

function assignGuardToShift(guard: Guard, shift: Shift): void {
  // TypeScript validates that guard and shift have correct structure
  console.log(`Assigning ${guard.name} to shift at ${shift.locationId}`);
}
```

Interface properties are fully typed with appropriate nullability. TypeScript will flag attempts to access non-existent properties or pass incorrect types:

```typescript
// This will cause a TypeScript error
const invalid: Guard = {
  id: 'g1',
  // Missing required fields: name, email, phone
};
```

### Validation with Zod

Use Zod schemas for runtime validation of user input:

```typescript
import { guardCreateSchema } from '@securitify/shared';

const guardData = {
  name: 'John Doe',
  email: 'john@example.com',
  phone: '+919876543210',
  // ... other fields
};

// Parse validates the data structure
const result = guardCreateSchema.safeParse(guardData);

if (result.success) {
  // Data is valid, proceed with API call
  console.log('Valid guard data:', result.data);
} else {
  // Validation failed, show errors
  console.log('Validation errors:', result.error.format());
}
```

Update schemas allow partial updates:

```typescript
import { guardUpdateSchema } from '@securitify/shared';

const partialUpdate = {
  name: 'John Updated', // Only updating name
  // Other fields are optional
};

const result = guardUpdateSchema.partial().safeParse(partialUpdate);
```

### Utility Functions

Use utility functions for common operations:

```typescript
import { formatDate, slugify, calculateShiftDuration } from '@securitify/shared';

// Format date for display
const formattedDate = formatDate(new Date(), {
  locale: 'en-US',
  format: 'medium'
}); // "Jan 20, 2024"

// Create URL slug
const slug = slugify('Security Guard Training'); // "security-guard-training"

// Calculate duration between two dates
const duration = calculateShiftDuration(
  new Date('2024-01-20T08:00:00Z'),
  new Date('2024-01-20T20:00:00Z')
); // 12 hours
```

## Building

### Development

The shared package compiles to JavaScript and generates type declarations for consuming packages:

```bash
npm run dev
```

The dev command watches for file changes and recompiles automatically. Type declarations are generated alongside JavaScript files in the dist directory.

### Production Build

Build the package for distribution:

```bash
npm run build
```

The build command compiles TypeScript with production optimizations. The output includes JavaScript files, type declarations (.d.ts files), and source maps. The package.json exports field controls which files are published to npm.

### Type Checking

Run TypeScript type checking without emitting files:

```bash
npm run typecheck
```

This command verifies that all types are correctly defined and that consuming packages can properly import and use the exported types. Type errors should be resolved before committing changes.

## Export Categories

### Entity Types

Entity types represent the core domain objects in the Securitify platform. Each entity has a corresponding interface, validation schema, and often related utility functions. Current entities include Guard, Shift, Incident, Alert, Location, Post, Tenant, User, Device, Attendance, and Document.

### Enumeration Types

Enumeration types define discrete value sets used throughout the platform. Status enums define entity states like active, inactive, pending, and archived. Role enums define user roles including admin, supervisor, guard, and viewer. Severity enums define alert levels from info through critical.

### API Types

API types define the structure of network communication. Request types define expected API input formats including pagination parameters and filter options. Response types define API output structures with data, meta, and error fields. Error types define standardized error responses with codes and messages.

### Utility Types

Utility types provide TypeScript helpers for common patterns. The PartialNullable type makes selected fields optional while preserving nullability. The ReadonlyTuple type creates immutable arrays. These utilities reduce repetitive type annotations throughout the codebase.

## Versioning

### Compatibility

The shared package follows semantic versioning. Major version changes indicate breaking changes to types or schemas that require consuming package updates. Minor version changes add new types or utilities without breaking existing code. Patch versions fix issues without functional changes.

### Breaking Changes

Breaking changes to the shared package require careful consideration because they affect all consuming packages. Type removals or renames require coordinated updates across desktop, mobile, server, and web packages. Schema changes may require database migrations and API version updates.

### Migration Guide

When updating the shared package, follow these steps:

1. Update the shared package with new types or schema changes
2. Run type checking to identify affected consuming packages
3. Update consuming packages to match new types
4. Run tests to verify functionality
5. Deploy changes in dependency order (shared first, then consumers)

## Contributing

### Adding New Types

When adding new entity types to the platform, start by defining the type in the shared package. Create the TypeScript interface, Zod schema, and any related utility functions. Export all new definitions from the main index file.

Follow existing naming conventions and file organization. Use consistent patterns for optional versus required fields. Add JSDoc comments for complex types to enable IDE tooltips.

### Modifying Existing Types

Modifying existing types requires coordination across all consuming packages. Consider whether the change is backward compatible. If types must be removed, consider deprecation warnings before removal.

Update Zod schemas when entity structures change. Ensure that validation rules remain appropriate for the new structure. Update error messages to reflect current field names and requirements.

### Testing

Test changes to the shared package by running type checking and building all consuming packages:

```bash
# In shared package
npm run typecheck
npm run build

# In consuming packages
npm run typecheck
```

Consuming package type errors indicate that the shared package change requires corresponding updates.

## Troubleshooting

### Import Errors

If imports from @securitify/shared fail, verify that the TypeScript paths are correctly configured. Check that the tsconfig.json includes the paths mapping. Ensure that the shared package is built before consuming packages attempt to import.

### Type Mismatches

Type mismatches between packages often indicate version inconsistencies. Verify that all packages use the same version of @securitify/shared. Check that the shared package has been rebuilt after changes.

### Missing Exports

Missing export errors indicate that the import path or export name is incorrect. Verify that the export exists in the shared package's index.ts. Check the export name for typos or case sensitivity issues.

## License

Securitify Shared is licensed under the MIT License. See the LICENSE file in the project repository for full license details.
