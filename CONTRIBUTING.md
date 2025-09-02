# Contributing to APEnt

Thank you for your interest in contributing to APEnt! This document provides guidelines and best practices for contributing to our enterprise monorepo.

## 📋 Table of Contents

- [Getting Started](#getting-started)
- [Development Workflow](#development-workflow)
- [Branch Strategy](#branch-strategy)
- [Commit Conventions](#commit-conventions)
- [Pull Request Process](#pull-request-process)
- [Code Review Checklist](#code-review-checklist)
- [Code Standards](#code-standards)
- [Testing Guidelines](#testing-guidelines)
- [Documentation Standards](#documentation-standards)

## 🚀 Getting Started

### Prerequisites

- Node.js 18+ and npm 9+
- PostgreSQL 14+
- Redis 6+
- Git 2.30+

### Initial Setup

1. **Fork and clone the repository**
   ```bash
   git clone https://github.com/your-username/APEnt.git
   cd APEnt
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env
   # Edit .env with your local configuration
   ```

4. **Build the project**
   ```bash
   npm run build
   ```

5. **Start development servers**
   ```bash
   npm run dev
   ```

## 🔄 Development Workflow

### 1. Create a Feature Branch
```bash
git checkout -b feature/JIRA-123-add-procurement-approval-flow
```

### 2. Make Your Changes
- Follow our [Code Standards](#code-standards)
- Write tests for new functionality
- Update documentation as needed

### 3. Test Your Changes
```bash
npm run test
npm run lint
npm run format:check
```

### 4. Commit Your Changes
```bash
git add .
git commit -m "feat(procurement): add multi-level approval workflow"
```

### 5. Push and Create PR
```bash
git push origin feature/JIRA-123-add-procurement-approval-flow
```

## 🌳 Branch Strategy

We follow **Git Flow** with some modifications for our monorepo structure:

### Main Branches

- **`main`** - Production-ready code, always deployable
- **`develop`** - Integration branch for features, represents next release
- **`staging`** - Pre-production testing branch

### Supporting Branches

#### Feature Branches
- **Naming**: `feature/JIRA-{ticket-number}-{short-description}`
- **Examples**: 
  - `feature/PROC-123-approval-workflow`
  - `feature/CRM-456-lead-scoring`
- **Branch from**: `develop`
- **Merge into**: `develop`

#### Release Branches
- **Naming**: `release/v{major}.{minor}.{patch}`
- **Examples**: `release/v1.2.0`
- **Branch from**: `develop`
- **Merge into**: `main` and `develop`

#### Hotfix Branches
- **Naming**: `hotfix/JIRA-{ticket-number}-{short-description}`
- **Examples**: `hotfix/SEC-789-jwt-vulnerability`
- **Branch from**: `main`
- **Merge into**: `main` and `develop`

#### Service-Specific Branches
For large service refactors:
- **Naming**: `service/{service-name}/feature-description`
- **Examples**: `service/procurement/database-migration`

### Branch Protection Rules

- **`main`**: Requires PR review, status checks, and admin enforcement
- **`develop`**: Requires PR review and all status checks to pass
- **`staging`**: Requires PR review

## 📝 Commit Conventions

We follow **Conventional Commits** specification with additional scope requirements for our monorepo:

### Format
```
<type>(<scope>): <subject>

[optional body]

[optional footer(s)]
```

### Types

- **feat**: New feature
- **fix**: Bug fix
- **docs**: Documentation changes
- **style**: Code style changes (formatting, missing semi colons, etc.)
- **refactor**: Code changes that neither fix a bug nor add a feature
- **perf**: Performance improvements
- **test**: Adding missing tests or correcting existing tests
- **build**: Changes that affect the build system or external dependencies
- **ci**: Changes to CI configuration files and scripts
- **chore**: Other changes that don't modify src or test files
- **revert**: Reverts a previous commit

### Scopes

#### Service Scopes
- **procurement**: Procurement service
- **finance**: Finance service
- **crm**: CRM service
- **incentive**: Incentive service
- **audit**: Audit service

#### Package Scopes
- **auth**: Authentication package
- **common**: Common utilities package
- **shared**: Shared types and constants

#### Infrastructure Scopes
- **api**: API Gateway
- **db**: Database changes
- **cache**: Redis/caching changes
- **docker**: Docker configuration
- **k8s**: Kubernetes configuration
- **ci**: CI/CD pipeline

#### General Scopes
- **deps**: Dependency updates
- **config**: Configuration changes
- **docs**: Documentation
- **security**: Security-related changes

### Examples

```bash
# Feature commits
feat(procurement): add multi-level approval workflow
feat(auth): implement refresh token rotation
feat(crm): add lead scoring algorithm

# Bug fixes
fix(finance): resolve currency conversion rounding error
fix(api): handle JWT expiration gracefully

# Documentation
docs(readme): update deployment instructions
docs(api): add OpenAPI specifications

# Configuration
chore(deps): update TypeScript to 5.3.0
config(docker): optimize production Dockerfile

# Performance
perf(crm): optimize database queries for lead search

# Breaking changes
feat(auth)!: migrate to RBAC v2 system

BREAKING CHANGE: Authentication system now requires role assignments
```

### Commit Message Guidelines

- **Subject line**: 50 characters or less
- **Body**: Wrap at 72 characters, explain what and why
- **Footer**: Reference issues, breaking changes
- Use imperative mood ("add" not "added")
- Capitalize first letter of subject
- No period at end of subject

## 🔍 Pull Request Process

### PR Title Format
```
<type>(<scope>): <description> [JIRA-TICKET]
```

**Examples**:
- `feat(procurement): add approval workflow [PROC-123]`
- `fix(auth): resolve JWT token validation [SEC-456]`

### PR Description Template

```markdown
## Description
Brief description of changes and motivation.

## Type of Change
- [ ] Bug fix (non-breaking change which fixes an issue)
- [ ] New feature (non-breaking change which adds functionality)
- [ ] Breaking change (fix or feature that would cause existing functionality to not work as expected)
- [ ] Documentation update
- [ ] Performance improvement
- [ ] Code refactoring

## Affected Services
- [ ] API Gateway
- [ ] Procurement Service
- [ ] Finance Service
- [ ] CRM Service
- [ ] Incentive Service
- [ ] Audit Service
- [ ] Shared Packages

## Testing
- [ ] Unit tests added/updated
- [ ] Integration tests added/updated
- [ ] Manual testing completed
- [ ] Performance testing (if applicable)

## Screenshots/Videos
(If applicable, add screenshots or videos demonstrating the changes)

## Breaking Changes
(List any breaking changes and migration steps)

## Related Issues
- Closes #123
- Related to JIRA-456

## Deployment Notes
(Any special deployment considerations)

## Checklist
- [ ] Code follows style guidelines
- [ ] Self-review completed
- [ ] Comments added for complex logic
- [ ] Documentation updated
- [ ] Tests pass locally
- [ ] No new linting errors
```

### PR Workflow

1. **Create Draft PR** - For work in progress
2. **Self Review** - Review your own code first
3. **Mark Ready for Review** - When complete
4. **Address Feedback** - Respond to review comments
5. **Approval** - Get required approvals
6. **Merge** - Squash and merge (preferred) or merge commit

## ✅ Code Review Checklist

### For Authors (Self-Review)

#### Code Quality
- [ ] Code follows TypeScript/ESLint standards
- [ ] No console.log statements in production code
- [ ] Proper error handling implemented
- [ ] No hardcoded secrets or sensitive data
- [ ] Code is DRY (Don't Repeat Yourself)
- [ ] Functions are single-purpose and well-named

#### Security
- [ ] Input validation implemented
- [ ] SQL injection prevention (parameterized queries)
- [ ] Authentication/authorization checks in place
- [ ] Sensitive data properly encrypted
- [ ] CORS settings appropriate

#### Performance
- [ ] Database queries optimized
- [ ] Proper indexing considered
- [ ] Caching implemented where appropriate
- [ ] No N+1 query problems
- [ ] Memory leaks prevented

#### Testing
- [ ] Unit tests written for new functionality
- [ ] Integration tests updated if needed
- [ ] Edge cases covered
- [ ] Test coverage maintained or improved
- [ ] Tests are deterministic and reliable

#### Documentation
- [ ] Code comments explain complex logic
- [ ] API documentation updated
- [ ] README updated if needed
- [ ] TypeScript types properly documented

### For Reviewers

#### Architecture & Design
- [ ] Changes align with system architecture
- [ ] Proper separation of concerns
- [ ] Consistent with existing patterns
- [ ] SOLID principles followed
- [ ] Microservice boundaries respected

#### Code Review
- [ ] Logic is correct and handles edge cases
- [ ] Code is readable and maintainable
- [ ] Naming conventions followed
- [ ] No code duplication
- [ ] Proper abstraction levels

#### Monorepo Considerations
- [ ] Changes don't break other services
- [ ] Shared package changes are backward compatible
- [ ] Dependencies properly managed
- [ ] Build system not impacted

#### Security Review
- [ ] Authentication properly implemented
- [ ] Authorization rules correct
- [ ] Input sanitization present
- [ ] No information leakage
- [ ] Security headers configured

#### Performance Review
- [ ] No performance regressions introduced
- [ ] Database changes reviewed for impact
- [ ] Caching strategy appropriate
- [ ] Resource usage reasonable

## 🎯 Code Standards

### TypeScript Guidelines

```typescript
// ✅ Good: Explicit return types
export function calculateTax(amount: number): number {
  return amount * 0.08;
}

// ❌ Bad: Implicit return type
export function calculateTax(amount: number) {
  return amount * 0.08;
}

// ✅ Good: Interface for object shapes
interface ProcurementItem {
  id: string;
  name: string;
  price: number;
  category: string;
}

// ❌ Bad: Type alias for object shapes
type ProcurementItem = {
  id: string;
  name: string;
  price: number;
  category: string;
};
```

### Import Organization

```typescript
// 1. Node modules
import express from 'express';
import jwt from 'jsonwebtoken';

// 2. Internal packages
import { ProcurementItem } from '@apent/shared';
import { hasPermission } from '@apent/auth';
import { logger } from '@apent/common';

// 3. Relative imports
import { AuthRequest } from '../types';
import { validateInput } from './validation';
```

### Error Handling

```typescript
// ✅ Good: Structured error handling
try {
  const result = await procurementService.createItem(data);
  return res.status(201).json({ success: true, data: result });
} catch (error) {
  logger.error('Failed to create procurement item', { error, data });
  return res.status(500).json({
    success: false,
    message: 'Internal server error',
    code: 'PROCUREMENT_CREATE_FAILED'
  });
}
```

### API Response Format

```typescript
// ✅ Consistent response structure
interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: {
    code: string;
    details?: any;
  };
  pagination?: {
    page: number;
    limit: number;
    total: number;
  };
}
```

## 🧪 Testing Guidelines

### Test Structure

```typescript
describe('ProcurementService', () => {
  describe('createItem', () => {
    it('should create a new procurement item successfully', async () => {
      // Arrange
      const itemData = {
        name: 'Office Supplies',
        price: 100,
        category: 'supplies'
      };

      // Act
      const result = await procurementService.createItem(itemData);

      // Assert
      expect(result).toBeDefined();
      expect(result.id).toBeTruthy();
      expect(result.name).toBe(itemData.name);
    });

    it('should throw error for invalid price', async () => {
      // Arrange
      const itemData = {
        name: 'Office Supplies',
        price: -100, // Invalid price
        category: 'supplies'
      };

      // Act & Assert
      await expect(procurementService.createItem(itemData))
        .rejects.toThrow('Price must be positive');
    });
  });
});
```

### Test Categories

- **Unit Tests**: Test individual functions/methods
- **Integration Tests**: Test service interactions
- **End-to-End Tests**: Test complete user workflows
- **Performance Tests**: Test system performance under load

## 📚 Documentation Standards

### Code Comments

```typescript
/**
 * Calculates the approval workflow for a procurement item based on
 * the item value and organizational hierarchy.
 * 
 * @param item - The procurement item to process
 * @param requester - The user requesting the item
 * @returns Promise resolving to the approval workflow steps
 * 
 * @example
 * ```typescript
 * const workflow = await calculateApprovalWorkflow(item, user);
 * console.log(workflow.steps); // ['manager', 'director', 'cfo']
 * ```
 */
export async function calculateApprovalWorkflow(
  item: ProcurementItem,
  requester: User
): Promise<ApprovalWorkflow> {
  // Implementation details...
}
```

### API Documentation

All API endpoints should be documented with OpenAPI/Swagger specifications.

### README Updates

When adding new features or changing existing functionality:
- Update relevant README files
- Include setup instructions
- Provide usage examples
- Document configuration options

## 🤝 Getting Help

- **Slack**: #apent-dev channel
- **Email**: dev-team@company.com
- **Office Hours**: Tuesdays 2-3 PM EST
- **Documentation**: [Internal Wiki](https://wiki.company.com/apent)

## 📜 License

By contributing to APEnt, you agree that your contributions will be licensed under the same license as the project.

---

Thank you for contributing to APEnt! 🚀
