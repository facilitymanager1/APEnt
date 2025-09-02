<!-- Use this file to provide workspace-specific custom instructions to Copilot. For more details, visit https://code.visualstudio.com/docs/copilot/copilot-customization#_use-a-githubcopilotinstructionsmd-file -->

# APEnt Monorepo - Copilot Instructions

## Project Overview
This is a TypeScript/Node.js monorepo for enterprise microservices including procurement, finance, CRM, incentive, and audit systems. The project uses npm workspaces with a modular architecture.

## Architecture Patterns
- **Monorepo Structure**: Use npm workspaces with packages in `apps/` and `packages/`
- **Microservices**: Each service in `apps/services/` should be independent
- **Shared Libraries**: Common code goes in `packages/shared`, `packages/auth`, `packages/common`
- **API Gateway**: Main API in `apps/api/` handles authentication and routing

## Code Style Guidelines
- Use TypeScript with strict typing
- Follow ESLint and Prettier configurations
- Prefer explicit return types for functions
- Use interfaces over types for object shapes
- Export interfaces and types from dedicated files

## Authentication & Authorization
- JWT-based authentication with refresh tokens
- RBAC (Role-Based Access Control) system
- Permissions format: `{service}:{action}` (e.g., `procurement:read`)
- Use `@apent/auth` package for authentication utilities

## Service Development
- Each service should have its own package.json and tsconfig.json
- Use Express.js for HTTP servers
- Include health check endpoints (`/health`)
- Use `@apent/common` for logging and HTTP clients
- Services run on ports 3001-3005

## Import Patterns
```typescript
// Shared packages
import { ProcurementItem } from '@apent/shared';
import { hasPermission } from '@apent/auth';
import { logger } from '@apent/common';

// Relative imports for local files
import { AuthRequest } from '../types';
import { authenticateToken } from '../middleware/auth';
```

## Error Handling
- Use consistent error response format
- Include proper HTTP status codes
- Log errors with appropriate detail level
- Return user-friendly error messages

## Testing
- Use Jest for testing
- Test files should end with `.test.ts` or `.spec.ts`
- Mock external dependencies
- Include unit tests for utilities and integration tests for APIs

## Environment Variables
- Use dotenv for local development
- Validate required environment variables on startup
- Use `@apent/common/config` for configuration management

## Logging
- Use Winston logger from `@apent/common`
- Create service-specific loggers
- Log at appropriate levels (error, warn, info, debug)
- Include contextual information in logs

## Database
- Use TypeORM or Prisma for database access
- Define entities in service-specific folders
- Use migrations for schema changes
- Include proper indexing and relationships

## API Design
- RESTful endpoints
- Consistent response format
- Use proper HTTP methods and status codes
- Include API versioning when needed
- Document endpoints with OpenAPI/Swagger

## Security Considerations
- Validate all inputs
- Use parameterized queries
- Implement rate limiting
- Sanitize user data
- Use HTTPS in production

## Performance
- Implement caching where appropriate
- Use connection pooling for databases
- Monitor and log performance metrics
- Optimize database queries

When generating code, ensure it follows these patterns and integrates well with the existing monorepo structure.
