# APEnt Custom Report Writer Service

A comprehensive, enterprise-grade report generation service that supports dynamic templates, scheduling, multiple output formats, and various delivery channels.

## 🚀 Features

### Core Functionality
- **Dynamic Report Templates**: Create flexible templates with custom fields, filters, grouping, and sorting
- **Multi-Format Output**: PDF, Excel, CSV, JSON, XML, and HTML report generation
- **Scheduling System**: Cron-based scheduling with timezone support
- **Real-time Preview**: Generate report previews without full execution
- **Role-based Access**: Fine-grained permissions for templates and reports

### Data Sources
- **Database Integration**: MySQL, PostgreSQL, MongoDB, Oracle, SQL Server
- **API Integration**: REST API data fetching with authentication
- **File Processing**: CSV, JSON, XML, Excel file reading
- **Custom Transformers**: Advanced data manipulation and aggregation

### Delivery Channels
- **Email Delivery**: Automated email with attachments
- **FTP/SFTP Upload**: File transfer to remote servers  
- **Cloud Storage**: AWS S3, Azure Blob Storage, Google Cloud Storage
- **Webhook Notifications**: HTTP callbacks with report data
- **Download Links**: Secure download URLs with expiration

### Advanced Features
- **Archive Management**: ZIP-based archiving with retention policies
- **Metrics & Analytics**: Execution statistics and performance monitoring
- **Currency Support**: Indian Rupee formatting and number systems
- **Template Validation**: Schema validation and syntax checking
- **Bulk Operations**: Execute multiple reports simultaneously

## � Core Business Templates

The service includes **7 pre-built enterprise templates** for common business scenarios:

### 1. **GST Summary for CA** �📋
Comprehensive GST analysis for Chartered Accountants
- **Category**: Tax & Compliance
- **Features**: GSTR-1/GSTR-3B reconciliation, Intra/Inter-state analysis
- **Grouping**: By transaction type, place of supply
- **Filters**: Date range, state codes, transaction types
- **Output**: Invoice details with tax breakdowns

### 2. **Top Customers by Value** 👥
Customer analysis based on purchase value and profitability
- **Category**: Sales Analysis
- **Features**: Customer tiering, RFM analysis, churn prediction
- **Grouping**: By customer tier, geography, category
- **Filters**: Analysis period, customer tiers
- **Output**: Customer rankings with purchase patterns

### 3. **Vendor Performance Analysis** 🏭
Comprehensive vendor evaluation and procurement insights
- **Category**: Procurement
- **Features**: On-time delivery, quality ratings, penalty tracking
- **Grouping**: By performance grade, category, location
- **Filters**: Time period, vendor category, performance grades
- **Output**: Vendor scorecards with KPIs

### 4. **Incentive ROI Analysis** 💰
Return on investment for sales incentives and bonus programs
- **Category**: Sales Performance
- **Features**: ROI calculation, success rate analysis, performance impact
- **Grouping**: By ROI category, incentive type
- **Filters**: Program period, incentive types, ROI categories
- **Output**: Program effectiveness with financial metrics

### 5. **Write-off Reasons Frequency** ❌
Analysis of write-offs to identify process improvements
- **Category**: Finance
- **Features**: Frequency analysis, pattern detection, department tracking
- **Grouping**: By category, frequency, financial impact
- **Filters**: Time period, categories, departments
- **Output**: Write-off trends with improvement opportunities

### 6. **Referral Integrity Report** 🔍
Fraud detection and referral program integrity monitoring
- **Category**: CRM & Fraud Detection
- **Features**: Suspicious pattern detection, integrity scoring
- **Grouping**: By risk level, conversion speed
- **Filters**: Analysis period, risk levels, referral status
- **Output**: Fraud risk assessment with referral insights

### 7. **Overdue Payments Analysis** ⏰
Comprehensive accounts receivable and collection insights
- **Category**: Finance & Collections
- **Features**: Aging analysis, collection efficiency, penalty calculation
- **Grouping**: By aging buckets, risk levels, customer categories
- **Filters**: Invoice periods, aging buckets, collection stages
- **Output**: Collection priorities with payment patterns

## 🎯 Template Categories

- Node.js 16+
- TypeScript 5+
- NPM 8+

## 🛠️ Installation

1. **Install Dependencies**
```bash
cd apps/services/reports
npm install
```

2. **Build the Service**
```bash
npm run build
```

3. **Start Development Server**
```bash
npm run dev
```

4. **Start Production Server**
```bash
npm start
```

## 📚 API Documentation

### Base URL
```
http://localhost:3006/api/reports
```

### Authentication
All endpoints require authentication. Include user information in headers:
```
X-User-Id: your-user-id
X-User-Email: your-email@example.com
```

### Core Templates Management

#### Get All Core Templates
```http
GET /core-templates
```

Response includes 7 pre-built business templates:
```json
{
  "success": true,
  "data": {
    "templates": [...],
    "stats": {
      "totalTemplates": 7,
      "activeTemplates": 7,
      "categoriesCount": 5,
      "templatesByCategory": {
        "tax": 1,
        "sales": 2,
        "procurement": 1,
        "finance": 2,
        "crm": 1
      }
    }
  }
}
```

#### Get Templates by Business Function
```http
GET /core-templates/business/{type}
```

Supported types:
- `gst` - GST & Tax Compliance templates
- `customers` - Customer analysis templates  
- `vendors` - Vendor & procurement templates
- `financial` - Financial reports
- `sales` - Sales & revenue templates
- `crm` - CRM & customer relations templates

#### Get Template Preview
```http
GET /core-templates/{templateId}/preview
```

Returns template structure with sample parameters:
```json
{
  "success": true,
  "data": {
    "template": { ... },
    "sampleParameters": {
      "start_date": "2024-01-01",
      "end_date": "2024-12-31"
    },
    "expectedColumns": [
      "Invoice Number",
      "Customer Name", 
      "Taxable Amount",
      "Total Tax"
    ]
  }
}
```

### Core Templates Usage Examples

#### 1. GST Summary Report for CA
Generate GST summary for chartered accountant review:
```http
POST /reports/execute/gst-summary
Content-Type: application/json

{
  "parameters": {
    "start_date": "2024-04-01",
    "end_date": "2024-06-30",
    "state_code": "MH",
    "min_amount": 50000
  },
  "format": "pdf"
}
```

#### 2. Top Customers by Value
Identify highest value customers for retention strategies:
```http
POST /reports/execute/top-customers
Content-Type: application/json

{
  "parameters": {
    "start_date": "2024-01-01", 
    "end_date": "2024-12-31",
    "limit": 50,
    "min_amount": 100000
  },
  "format": "excel"
}
```

#### 3. Vendor Performance Analysis
Evaluate supplier performance metrics:
```http
POST /reports/execute/vendor-performance
Content-Type: application/json

{
  "parameters": {
    "start_date": "2024-01-01",
    "end_date": "2024-12-31",
    "min_orders": 10,
    "category": "Electronics"
  },
  "format": "pdf"
}
```

#### 4. Incentive ROI Analysis
Calculate return on investment for incentive programs:
```http
POST /reports/execute/incentive-roi
Content-Type: application/json

{
  "parameters": {
    "start_date": "2024-01-01",
    "end_date": "2024-12-31",
    "program_type": "referral",
    "min_participants": 50
  },
  "format": "excel"
}
```

#### 5. Write-off Reasons Analysis
Analyze patterns in financial write-offs:
```http
POST /reports/execute/writeoff-analysis
Content-Type: application/json

{
  "parameters": {
    "start_date": "2024-01-01",
    "end_date": "2024-12-31",
    "min_amount": 10000,
    "department": "Sales"
  },
  "format": "pdf"
}
```

#### 6. Referral Integrity Report
Detect potential fraud in referral programs:
```http
POST /reports/execute/referral-integrity
Content-Type: application/json

{
  "parameters": {
    "start_date": "2024-01-01",
    "end_date": "2024-12-31",
    "min_integrity_score": 0.7,
    "program_id": "REF2024"
  },
  "format": "excel"
}
```

#### 7. Overdue Payments Report
Track outstanding receivables for collections:
```http
POST /reports/execute/overdue-payments
Content-Type: application/json

{
  "parameters": {
    "as_of_date": "2024-01-31",
    "min_amount": 25000,
    "max_days_overdue": 180,
    "customer_type": "enterprise"
  },
  "format": "pdf"
}
```

### Template Management

#### Create Template
```http
POST /templates
Content-Type: application/json

{
  "name": "Monthly Sales Report",
  "description": "Comprehensive monthly sales analysis",
  "category": "sales",
  "dataSource": {
    "type": "database",
    "config": {
      "type": "mysql",
      "host": "localhost",
      "database": "sales_db",
      "query": "SELECT * FROM sales WHERE date >= ? AND date <= ?"
    }
  },
  "fields": [
    {
      "name": "product_name",
      "label": "Product Name",
      "type": "string",
      "required": true
    },
    {
      "name": "amount",
      "label": "Sales Amount",
      "type": "currency",
      "format": "INR"
    }
  ],
  "filters": [
    {
      "field": "date",
      "operator": "between",
      "required": true,
      "label": "Date Range"
    }
  ],
  "grouping": {
    "enabled": true,
    "fields": ["category"],
    "aggregations": [
      {
        "field": "amount",
        "function": "sum",
        "label": "Total Sales"
      }
    ]
  }
}
```

#### Get Templates
```http
GET /templates?page=1&limit=10&category=sales
```

#### Preview Template
```http
POST /templates/{templateId}/preview
Content-Type: application/json

{
  "parameters": {
    "start_date": "2024-01-01",
    "end_date": "2024-01-31"
  },
  "format": "pdf",
  "sampleSize": 100
}
```

### Report Execution

#### Execute Report
```http
POST /execute
Content-Type: application/json

{
  "templateId": "template-123",
  "parameters": {
    "start_date": "2024-01-01",
    "end_date": "2024-01-31"
  },
  "format": "pdf",
  "delivery": {
    "type": "email",
    "config": {
      "to": ["manager@example.com"],
      "subject": "Monthly Sales Report - January 2024"
    }
  }
}
```

#### Get Execution Status
```http
GET /executions/{executionId}
```

#### Download Report
```http
GET /download/{resultId}
```

### Scheduling

#### Create Schedule
```http
POST /schedules
Content-Type: application/json

{
  "templateId": "template-123",
  "name": "Weekly Sales Summary",
  "cronExpression": "0 9 * * 1",
  "timezone": "Asia/Kolkata",
  "parameters": {
    "dynamic_date_range": "last_week"
  },
  "format": "excel",
  "delivery": {
    "type": "email",
    "config": {
      "to": ["team@example.com"],
      "subject": "Weekly Sales Summary - Week {{week_number}}"
    }
  }
}
```

#### Get Schedules
```http
GET /schedules?active=true
```

#### Toggle Schedule
```http
POST /schedules/{scheduleId}/toggle
```

## 🔧 Configuration

### Environment Variables

```env
# Service Configuration
PORT=3006
NODE_ENV=production
SERVICE_NAME=reports-service

# Database (if using database sources)
DB_HOST=localhost
DB_PORT=5432
DB_NAME=apent_db
DB_USER=reports_user
DB_PASSWORD=secure_password

# Email Configuration (for email delivery)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password

# Storage Configuration
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key
AWS_REGION=us-east-1
AWS_S3_BUCKET=reports-bucket

# Archive Configuration
ARCHIVE_PATH=/var/reports/archives
ARCHIVE_RETENTION_DAYS=90
```

## 📊 Report Formats

### PDF Reports
- Professional layouts with headers/footers
- Charts and graphs support
- Indian currency formatting
- Custom styling with CSS

### Excel Reports
- Multiple worksheets
- Formulas and calculations  
- Conditional formatting
- Charts and pivot tables

### CSV Reports
- UTF-8 encoding
- Custom delimiters
- Header row option
- Proper escaping

### JSON Reports
- Structured data format
- Nested objects support
- Array handling
- Schema validation

## 🎯 Usage Examples

### 1. Sales Dashboard Template
```javascript
const salesTemplate = {
  name: "Sales Dashboard",
  dataSource: {
    type: "database",
    config: {
      type: "mysql",
      query: `
        SELECT 
          p.name as product_name,
          c.name as customer_name,
          s.amount,
          s.date,
          s.region
        FROM sales s
        JOIN products p ON s.product_id = p.id
        JOIN customers c ON s.customer_id = c.id
        WHERE s.date BETWEEN ? AND ?
      `
    }
  },
  grouping: {
    enabled: true,
    fields: ["region", "product_name"],
    aggregations: [
      { field: "amount", function: "sum", label: "Total Sales" },
      { field: "amount", function: "count", label: "Number of Sales" }
    ]
  }
};
```

### 2. Customer Analysis Report
```javascript
const customerTemplate = {
  name: "Customer Analysis",
  dataSource: {
    type: "api",
    config: {
      url: "https://api.example.com/customers",
      method: "GET",
      authentication: {
        type: "bearer",
        token: "your-api-token"
      }
    }
  },
  fields: [
    { name: "customer_id", label: "Customer ID", type: "string" },
    { name: "total_orders", label: "Total Orders", type: "number" },
    { name: "total_spent", label: "Total Spent", type: "currency", format: "INR" }
  ]
};
```

### 3. Inventory Report from Excel
```javascript
const inventoryTemplate = {
  name: "Inventory Status",
  dataSource: {
    type: "file",
    config: {
      type: "excel",
      path: "/data/inventory.xlsx"
    }
  },
  filters: [
    { field: "stock_level", operator: "lt", value: 10, label: "Low Stock Items" }
  ]
};
```

## 🔒 Security Features

### Role-Based Access Control
```javascript
// Template permissions
const permissions = [
  "reports:read",      // View templates and reports
  "reports:create",    // Create new templates
  "reports:update",    // Modify templates
  "reports:delete",    // Delete templates
  "reports:execute",   // Execute reports
  "reports:schedule",  // Create/manage schedules
  "reports:preview",   // Generate previews
  "reports:archive",   // Access archives
  "reports:metrics",   // View metrics
  "reports:manage"     // Full administrative access
];
```

### Data Security
- Parameter sanitization
- SQL injection prevention
- File path validation
- Authentication token validation

## 📈 Monitoring & Metrics

### Available Metrics
- Report execution count
- Average execution time
- Success/failure rates
- Template usage statistics
- Data source performance
- Delivery success rates

### Health Check
```http
GET /health
```

Response:
```json
{
  "status": "healthy",
  "service": "reports-service",
  "version": "1.0.0",
  "uptime": "2h 30m 15s",
  "checks": {
    "database": "connected",
    "storage": "available",
    "memory": "normal"
  }
}
```

## 🛡️ Error Handling

The service provides comprehensive error handling with detailed error messages:

```json
{
  "success": false,
  "error": "Template validation failed",
  "details": {
    "field": "dataSource.config.query",
    "message": "SQL query contains invalid syntax"
  },
  "errorCode": "TEMPLATE_VALIDATION_ERROR",
  "timestamp": "2024-01-15T10:30:00Z",
  "requestId": "req-123456"
}
```

## 🚀 Deployment

### Docker Deployment
```dockerfile
FROM node:16-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY dist ./dist
EXPOSE 3006
CMD ["node", "dist/index.js"]
```

### Kubernetes Deployment
```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: reports-service
spec:
  replicas: 3
  selector:
    matchLabels:
      app: reports-service
  template:
    metadata:
      labels:
        app: reports-service
    spec:
      containers:
      - name: reports-service
        image: apent/reports-service:1.0.0
        ports:
        - containerPort: 3006
        env:
        - name: NODE_ENV
          value: production
```

## 🧪 Testing

```bash
# Run tests
npm test

# Run with coverage
npm run test:coverage

# Run in watch mode
npm run test:watch
```

## 📝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## 📄 License

MIT License - see LICENSE file for details.

## 🔗 Related Services

- **@apent/auth**: Authentication and authorization
- **@apent/common**: Shared utilities and logging
- **@apent/shared**: Common types and constants

---

*Built with ❤️ for APEnt Enterprise Platform*
