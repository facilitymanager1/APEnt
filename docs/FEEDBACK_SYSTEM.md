# APEnt Feedback System

## Overview

The APEnt Feedback System is a comprehensive solution for capturing, analyzing, and processing user feedback within the APEnt application ecosystem. It provides an automated pipeline from feedback collection to Root Cause Analysis (RCA) ticket creation and product backlog management.

## Features

### 🎯 Multi-Modal Feedback Collection
- **Quick Feedback**: Thumbs up/down for immediate sentiment capture
- **Detailed Feedback**: Structured forms with categorization and priority
- **Bug Reports**: Comprehensive issue reporting with environment context
- **Feature Requests**: User story and acceptance criteria collection

### 🧠 Intelligent Processing Pipeline
- **Sentiment Analysis**: AI-powered sentiment detection and confidence scoring
- **Keyword Extraction**: Automatic identification of key themes and topics
- **Category Classification**: Smart categorization into predefined business areas
- **Priority Scoring**: Business impact assessment and priority calculation

### 🎟️ Automated RCA Management
- **Auto-Ticket Creation**: Automatic RCA ticket generation for critical issues
- **Similar Issue Detection**: Prevention of duplicate tickets through similarity analysis
- **Team Assignment**: Rule-based assignment to appropriate team members
- **Progress Tracking**: Comprehensive analytics and resolution time monitoring

### 📋 Product Backlog Integration
- **Feature Prioritization**: Weighted scoring algorithm for backlog item prioritization
- **User Impact Assessment**: Data-driven user impact scoring
- **Velocity Tracking**: Development team velocity and estimation analytics
- **Business Value Calculation**: ROI-based prioritization support

### 🔔 Notification System
- **Multi-Channel Notifications**: Email, SMS, Push, and Slack integration
- **Smart Routing**: Context-aware notification routing to relevant teams
- **Acknowledgment Tracking**: User feedback acknowledgment and response tracking
- **Escalation Management**: Priority-based escalation workflows

## Architecture

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────────┐
│  React Widget   │───▶│   Express API    │───▶│  Processing Engine  │
│                 │    │                  │    │                     │
│ • Quick Rating  │    │ • Rate Limiting  │    │ • Sentiment Analysis│
│ • Detailed Form │    │ • Validation     │    │ • Categorization    │
│ • Bug Reports   │    │ • Authentication │    │ • Priority Scoring  │
│ • Feature Req   │    │ • Async Queue    │    │ • Keyword Extract   │
└─────────────────┘    └──────────────────┘    └─────────────────────┘
                                                          │
                         ┌─────────────────────────────────┴─────────────────────────────────┐
                         │                                                                   │
                         ▼                                                                   ▼
            ┌─────────────────────┐                                            ┌─────────────────────┐
            │    RCA Service      │                                            │  Backlog Service    │
            │                     │                                            │                     │
            │ • Ticket Creation   │                                            │ • Item Creation     │
            │ • Assignment Logic  │                                            │ • Priority Scoring  │
            │ • Resolution Track  │                                            │ • Effort Estimation │
            │ • Team Notification │                                            │ • Velocity Tracking │
            └─────────────────────┘                                            └─────────────────────┘
                         │                                                                   │
                         └─────────────────────┐                   ┌───────────────────────┘
                                               │                   │
                                               ▼                   ▼
                                    ┌─────────────────────────────────┐
                                    │      PostgreSQL Database        │
                                    │                                 │
                                    │ • feedback                      │
                                    │ • feedback_analysis             │
                                    │ • rca_tickets                   │
                                    │ • backlog_items                 │
                                    │ • feedback_notifications        │
                                    └─────────────────────────────────┘
```

## Database Schema

The feedback system uses a comprehensive PostgreSQL schema with the following main tables:

### Core Tables
- **feedback**: Main feedback storage with context and metadata
- **feedback_analysis**: AI analysis results (sentiment, keywords, categorization)
- **feedback_responses**: Admin responses and acknowledgments
- **feedback_tags**: Flexible tagging system

### RCA Management
- **rca_tickets**: Root cause analysis ticket tracking
- **rca_ticket_feedback**: Many-to-many linking of tickets to feedback
- **rca_ticket_history**: Complete audit trail for ticket changes

### Backlog Management
- **backlog_items**: Product backlog with prioritization scoring
- **backlog_item_feedback**: Linking backlog items to source feedback
- **backlog_item_history**: Backlog item change tracking

### Notifications
- **feedback_notifications**: Notification queue and delivery tracking

## Installation

### Prerequisites
- Node.js 18+ with TypeScript
- PostgreSQL 12+
- Redis (optional, for caching)

### Setup Steps

1. **Install dependencies**:
```bash
cd apps/api
npm install
```

2. **Install required packages**:
```bash
npm install pg @types/pg express-validator
```

3. **Set up database**:
```sql
-- Run the schema creation script
\i infra/database/feedback-schema.sql
```

4. **Configure environment variables**:
```bash
# Database
DATABASE_URL=postgresql://username:password@localhost:5432/apent_db

# Feedback System Features
ENABLE_FEEDBACK_NOTIFICATIONS=true
ENABLE_SENTIMENT_ANALYSIS=true
AUTO_CREATE_RCA_TICKETS=true
AUTO_CREATE_BACKLOG_ITEMS=true

# Notification Settings (optional)
SMTP_HOST=smtp.company.com
SMTP_PORT=587
SMTP_USER=notifications@company.com
SMTP_PASS=password
SLACK_WEBHOOK_URL=https://hooks.slack.com/...
```

5. **Initialize the feedback system**:
```typescript
import { createFeedbackSystem } from './src/feedback-system';

const feedbackSystem = createFeedbackSystem({
  databaseUrl: process.env.DATABASE_URL,
  enableNotifications: true,
  enableSentimentAnalysis: true,
  autoCreateRCATickets: true,
  autoCreateBacklogItems: true
});

// Initialize database tables
await feedbackSystem.initialize();

// Set up Express routes
feedbackSystem.setupRoutes(app);
```

## Usage

### Frontend Integration

Add the feedback widget to your React application:

```typescript
import { FeedbackWidget } from './components/FeedbackWidget';

function App() {
  return (
    <div>
      {/* Your app content */}
      <FeedbackWidget />
    </div>
  );
}
```

### API Endpoints

#### Submit Feedback
```http
POST /api/feedback
Content-Type: application/json

{
  "type": "detailed",
  "title": "Feature Request: Dark Mode",
  "description": "Please add dark mode support",
  "category": "ui",
  "priority": "medium",
  "page": "/dashboard",
  "context": {
    "feature": "dashboard",
    "userAgent": "Mozilla/5.0..."
  }
}
```

#### Get Feedback Analytics
```http
GET /api/feedback/analytics?timeframe=30d&groupBy=category
```

#### Get System Health
```http
GET /api/feedback-system/health
```

### Processing Pipeline

The feedback processing pipeline automatically:

1. **Validates and stores** feedback with context metadata
2. **Analyzes sentiment** and extracts keywords using ML techniques
3. **Categorizes feedback** into predefined business areas
4. **Calculates priority scores** based on business impact assessment
5. **Creates RCA tickets** for critical issues requiring investigation
6. **Generates backlog items** for feature requests and improvements
7. **Sends notifications** to relevant team members and stakeholders
8. **Tracks metrics** for continuous improvement

## Configuration

### Sentiment Analysis Settings

```typescript
// Custom keyword categories
const customCategories = {
  billing: ['payment', 'invoice', 'subscription', 'pricing'],
  security: ['login', 'password', 'authentication', 'privacy']
};

// Advanced sentiment analysis (external service)
const sentimentService = new AdvancedSentimentAnalysisService({
  provider: 'google-cloud', // or 'aws-comprehend', 'azure-text'
  apiKey: process.env.SENTIMENT_API_KEY
});
```

### RCA Ticket Assignment Rules

```typescript
// Team assignment configuration
const assignmentRules = {
  ui: ['frontend-team@company.com'],
  performance: ['backend-team@company.com', 'devops@company.com'],
  security: ['security-team@company.com', 'tech-lead@company.com'],
  billing: ['finance-team@company.com', 'product@company.com']
};
```

### Notification Templates

```typescript
// Custom notification templates
const templates = {
  feedback_acknowledgment: {
    title: 'Thank you for your feedback!',
    message: 'We received your {type} feedback and will review it within 24 hours.',
    channels: ['email']
  },
  rca_created: {
    title: 'Investigation Started: {title}',
    message: 'We have started investigating the issue you reported.',
    channels: ['email', 'push']
  }
};
```

## Analytics and Reporting

### Feedback Metrics
- Submission volume by type, page, and time
- Sentiment distribution and trends
- Category breakdown and emerging themes
- User satisfaction scores and NPS calculation

### RCA Performance
- Average resolution time by priority and category
- Team performance and workload distribution
- Similar issue detection accuracy
- Escalation patterns and bottleneck identification

### Backlog Insights
- Priority score distribution and accuracy
- Development velocity and estimation accuracy
- Business value realization tracking
- User impact assessment validation

## Monitoring and Alerting

### System Health Checks
- Database connection and query performance
- Processing queue backlog monitoring
- Sentiment analysis service availability
- Notification delivery success rates

### Custom Alerts
- Spike in negative feedback detection
- Critical issue auto-escalation
- Processing pipeline failure notifications
- Team response time SLA monitoring

## Security Considerations

### Data Protection
- **PII Anonymization**: Automatic removal of personally identifiable information
- **Data Retention**: Configurable retention policies for GDPR compliance
- **Access Controls**: Role-based access to sensitive feedback data
- **Audit Logging**: Complete audit trail for all feedback operations

### API Security
- **Rate Limiting**: Prevents feedback bombing and abuse
- **Input Validation**: Comprehensive sanitization and validation
- **Authentication**: JWT-based user authentication for sensitive operations
- **HTTPS Only**: All feedback submission encrypted in transit

## Performance Optimization

### Database Performance
- **Indexing Strategy**: Optimized indexes for common query patterns
- **Connection Pooling**: Efficient database connection management
- **Query Optimization**: Optimized analytics queries with proper LIMIT clauses
- **Data Archival**: Automatic archival of old feedback data

### Processing Efficiency
- **Async Processing**: Non-blocking feedback processing pipeline
- **Batch Operations**: Bulk processing for improved throughput
- **Caching**: Redis caching for frequently accessed data
- **Queue Management**: Background processing with retry logic

## Troubleshooting

### Common Issues

**Database Connection Errors**
```bash
# Check database connectivity
npm run db:test-connection

# Verify schema
npm run db:verify-schema
```

**Processing Pipeline Failures**
```bash
# Check processing queue
npm run feedback:queue-status

# Retry failed processing
npm run feedback:retry-failed
```

**Notification Delivery Issues**
```bash
# Test notification services
npm run notifications:test

# Check delivery logs
npm run notifications:logs --filter=failed
```

### Performance Issues

**Slow Analytics Queries**
```sql
-- Check for missing indexes
EXPLAIN ANALYZE SELECT * FROM feedback_analytics WHERE created_at > NOW() - INTERVAL '30 days';

-- Optimize with proper indexing
CREATE INDEX CONCURRENTLY idx_feedback_created_at_partial 
ON feedback(created_at) WHERE created_at > '2024-01-01';
```

**High Memory Usage**
```bash
# Monitor processing memory usage
npm run feedback:monitor-memory

# Adjust batch sizes
export FEEDBACK_BATCH_SIZE=100
```

## Contributing

### Development Setup
1. Fork the repository and create a feature branch
2. Install dependencies: `npm install`
3. Set up local database with test data: `npm run db:setup-test`
4. Run tests: `npm test`
5. Start development server: `npm run dev`

### Testing
```bash
# Unit tests
npm run test:unit

# Integration tests
npm run test:integration

# End-to-end tests
npm run test:e2e

# Load testing
npm run test:load
```

### Code Quality
- ESLint configuration for consistent code style
- Prettier for automatic code formatting
- Husky pre-commit hooks for quality checks
- SonarQube integration for code quality metrics

## Roadmap

### Short Term (Next Sprint)
- [ ] Advanced sentiment analysis with external ML services
- [ ] Real-time feedback dashboard for admin users
- [ ] Slack integration for team notifications
- [ ] Automated feedback categorization improvements

### Medium Term (Next Quarter)
- [ ] Machine learning model training for better categorization
- [ ] Advanced analytics dashboard with custom reporting
- [ ] Integration with existing ticketing systems (Jira, ServiceNow)
- [ ] Mobile SDK for native app feedback collection

### Long Term (Next 6 Months)
- [ ] Multi-language feedback support with translation
- [ ] Predictive analytics for proactive issue identification
- [ ] Customer journey mapping integration
- [ ] Voice feedback analysis and transcription

## Support

### Documentation
- [API Documentation](./docs/api.md)
- [Database Schema Reference](./docs/schema.md)
- [Analytics Guide](./docs/analytics.md)
- [Notification Configuration](./docs/notifications.md)

### Getting Help
- Technical Issues: [Create GitHub Issue](https://github.com/company/apent/issues)
- Feature Requests: [Product Feedback](mailto:product@company.com)
- Security Issues: [Security Team](mailto:security@company.com)

### Community
- [Development Slack Channel](https://company.slack.com/channels/apent-dev)
- [Product Discussion Forum](https://forum.company.com/apent)
- [Monthly Development Sync](https://calendar.company.com/apent-sync)

---

**Version**: 1.0.0  
**Last Updated**: January 2024  
**Maintainer**: APEnt Development Team
