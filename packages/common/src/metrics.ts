// --- Additional Business Event Metrics ---

// User Login/Authentication Events
export const userAuthEvents = new promClient.Counter({
	name: 'apent_user_auth_events_total',
	help: 'Total number of user authentication events',
	labelNames: ['event', 'status', 'service'] // event: 'login', 'logout', 'auth_failure', etc.
});

// Document Upload/Download Events
export const documentEvents = new promClient.Counter({
	name: 'apent_document_events_total',
	help: 'Total number of document upload/download events',
	labelNames: ['event', 'status', 'service'] // event: 'upload', 'download', 'delete', etc.
});

// Approval Workflow Events
export const approvalWorkflowEvents = new promClient.Counter({
	name: 'apent_approval_workflow_events_total',
	help: 'Total number of approval workflow events',
	labelNames: ['step', 'status', 'service'] // step: 'initiated', 'approved', 'rejected', etc.
});

// SLA Breach/Escalation Events
export const slaBreachEvents = new promClient.Counter({
	name: 'apent_sla_breach_events_total',
	help: 'Total number of SLA breach or escalation events',
	labelNames: ['event', 'severity', 'service'] // event: 'breach', 'escalation', etc.
});

// API Key Usage/Quota Events
export const apiKeyUsageEvents = new promClient.Counter({
	name: 'apent_api_key_usage_events_total',
	help: 'Total number of API key usage/quota events',
	labelNames: ['event', 'status', 'service'] // event: 'used', 'quota_exceeded', etc.
});

// Data Import/Export Events
export const dataTransferEvents = new promClient.Counter({
	name: 'apent_data_transfer_events_total',
	help: 'Total number of data import/export events',
	labelNames: ['event', 'status', 'service'] // event: 'import', 'export', etc.
});



// --- Utility Functions for Additional Business Events ---

/**
 * Increment a user authentication event
 */
export const incrementUserAuthEvent = (event: string, status: string, serviceName: string) => {
	userAuthEvents.labels(event, status, serviceName).inc();
};

/**
 * Increment a document event
 */
export const incrementDocumentEvent = (event: string, status: string, serviceName: string) => {
	documentEvents.labels(event, status, serviceName).inc();
};

/**
 * Increment an approval workflow event
 */
export const incrementApprovalWorkflowEvent = (step: string, status: string, serviceName: string) => {
	approvalWorkflowEvents.labels(step, status, serviceName).inc();
};

/**
 * Increment an SLA breach or escalation event
 */
export const incrementSlaBreachEvent = (event: string, severity: string, serviceName: string) => {
	slaBreachEvents.labels(event, severity, serviceName).inc();
};

/**
 * Increment an API key usage/quota event
 */
export const incrementApiKeyUsageEvent = (event: string, status: string, serviceName: string) => {
	apiKeyUsageEvents.labels(event, status, serviceName).inc();
};

/**
 * Increment a data import/export event
 */
export const incrementDataTransferEvent = (event: string, status: string, serviceName: string) => {
	dataTransferEvents.labels(event, status, serviceName).inc();
};
// --- Business-Specific Metrics ---

// Procurement: Purchase Order Events
export const poEventsTotal = new promClient.Counter({
	name: 'apent_procurement_po_events_total',
	help: 'Total number of purchase order events',
	labelNames: ['event', 'status', 'service'] // event: 'created', 'approved', 'rejected', etc.
});

// Finance: Invoice/Payment Processing
export const financeInvoiceEvents = new promClient.Counter({
	name: 'apent_finance_invoice_events_total',
	help: 'Total number of finance invoice/payment events',
	labelNames: ['event', 'status', 'service'] // event: 'invoice_created', 'payment_processed', etc.
});

// CRM: Customer Onboarding/Lead Conversion
export const crmLeadEvents = new promClient.Counter({
	name: 'apent_crm_lead_events_total',
	help: 'Total number of CRM lead/customer events',
	labelNames: ['event', 'status', 'service'] // event: 'lead_created', 'converted', etc.
});

// Incentive: Payouts and Clawbacks
export const incentivePayoutEvents = new promClient.Counter({
	name: 'apent_incentive_payout_events_total',
	help: 'Total number of incentive payout/clawback events',
	labelNames: ['event', 'status', 'service'] // event: 'payout', 'clawback', etc.
});

// Audit: Event Counts by Type
export const auditEventCounts = new promClient.Counter({
	name: 'apent_audit_event_counts_total',
	help: 'Total number of audit events by type',
	labelNames: ['event_type', 'service']
});



// --- Utility Functions for Business Metrics ---

/**
 * Increment a purchase order event (Procurement)
 */
export const incrementPOEvent = (event: string, status: string, serviceName: string) => {
	poEventsTotal.labels(event, status, serviceName).inc();
};

/**
 * Increment a finance invoice/payment event (Finance)
 */
export const incrementFinanceInvoiceEvent = (event: string, status: string, serviceName: string) => {
	financeInvoiceEvents.labels(event, status, serviceName).inc();
};

/**
 * Increment a CRM lead/customer event (CRM)
 */
export const incrementCRMLeadEvent = (event: string, status: string, serviceName: string) => {
	crmLeadEvents.labels(event, status, serviceName).inc();
};

/**
 * Increment an incentive payout/clawback event (Incentive)
 */
export const incrementIncentivePayoutEvent = (event: string, status: string, serviceName: string) => {
	incentivePayoutEvents.labels(event, status, serviceName).inc();
};

/**
 * Increment an audit event by type (Audit)
 */
export const incrementAuditEvent = (eventType: string, serviceName: string) => {
	auditEventCounts.labels(eventType, serviceName).inc();
};
// Database Connection Pool
export const dbConnectionPool = new promClient.Gauge({
	name: 'apent_db_connection_pool',
	help: 'Database connection pool status',
	labelNames: ['status', 'service'] // 'active', 'idle', 'waiting'
});

// Queue Depth Gauge
export const queueDepth = new promClient.Gauge({
	name: 'apent_queue_depth',
	help: 'Number of messages in queue',
	labelNames: ['queue_name', 'service']
});

// Queue Processing Rate
export const queueProcessedTotal = new promClient.Counter({
	name: 'apent_queue_processed_total',
	help: 'Total number of processed queue messages',
	labelNames: ['queue_name', 'status', 'service'] // 'success', 'failure'
});

// Payment Processing Time
export const paymentProcessingTime = new promClient.Histogram({
	name: 'apent_payment_processing_duration_seconds',
	help: 'Payment processing duration in seconds',
	labelNames: ['gateway', 'payment_method'],
	buckets: [0.1, 0.5, 1, 2, 5, 10, 30]
});

// Payment Errors
export const paymentErrors = new promClient.Counter({
	name: 'apent_payment_errors_total',
	help: 'Total number of payment processing errors',
	labelNames: ['gateway', 'error_type']
});

// User Session Metrics
export const activeSessions = new promClient.Gauge({
	name: 'apent_active_sessions',
	help: 'Number of active user sessions',
	labelNames: ['service']
});

// API Response Size
export const apiResponseSize = new promClient.Histogram({
	name: 'apent_api_response_size_bytes',
	help: 'API response size in bytes',
	labelNames: ['method', 'endpoint', 'service'],
	buckets: [100, 1000, 5000, 10000, 50000, 100000, 500000, 1000000]
});



/**
 * Utility: Track queue depth
 */
export const setQueueDepth = (queueName: string, depth: number, serviceName: string) => {
	queueDepth.labels(queueName, serviceName).set(depth);
};

/**
 * Utility: Increment processed queue messages
 */
export const incrementQueueProcessed = (queueName: string, status: 'success' | 'failure', serviceName: string) => {
	queueProcessedTotal.labels(queueName, status, serviceName).inc();
};

/**
 * Utility: Record payment processing time
 */
export const recordPaymentProcessingTime = (gateway: string, paymentMethod: string, duration: number) => {
	paymentProcessingTime.labels(gateway, paymentMethod).observe(duration);
};

/**
 * Utility: Record payment error
 */
export const recordPaymentError = (gateway: string, errorType: string) => {
	paymentErrors.labels(gateway, errorType).inc();
};

/**
 * Utility: Set active user sessions
 */
export const setActiveSessions = (count: number, serviceName: string) => {
	activeSessions.labels(serviceName).set(count);
};

/**
 * Utility: Record API response size
 */
export const recordApiResponseSize = (method: string, endpoint: string, serviceName: string, size: number) => {
	apiResponseSize.labels({ method, endpoint, service: serviceName }).observe(size);
};

import * as promClient from 'prom-client';
import { Request, Response, NextFunction } from 'express';

// Prometheus Registry
export const register = new promClient.Registry();
promClient.collectDefaultMetrics({ register });

// HTTP Request Duration Histogram
export const httpRequestDuration = new promClient.Histogram({
	name: 'apent_http_request_duration_seconds',
	help: 'HTTP request duration in seconds',
	labelNames: ['method', 'endpoint', 'status_code', 'service'],
	buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10]
});

// HTTP Request Counter
export const httpRequestsTotal = new promClient.Counter({
	name: 'apent_http_requests_total',
	help: 'Total number of HTTP requests',
	labelNames: ['method', 'endpoint', 'status', 'service']
});

// Active Connections Gauge
export const activeConnections = new promClient.Gauge({
	name: 'apent_active_connections',
	help: 'Number of active connections',
	labelNames: ['service']
});

// Database Query Duration
export const dbQueryDuration = new promClient.Histogram({
	name: 'apent_db_query_duration_seconds',
	help: 'Database query duration in seconds',
	labelNames: ['query_type', 'table', 'service'],
	buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.25, 0.5, 1, 2, 5]
});

// Register all metrics
register.registerMetric(httpRequestDuration);
register.registerMetric(httpRequestsTotal);
register.registerMetric(activeConnections);
register.registerMetric(dbQueryDuration);
register.registerMetric(poEventsTotal);
register.registerMetric(financeInvoiceEvents);
register.registerMetric(crmLeadEvents);
register.registerMetric(incentivePayoutEvents);
register.registerMetric(auditEventCounts);
register.registerMetric(userAuthEvents);
register.registerMetric(documentEvents);
register.registerMetric(approvalWorkflowEvents);
register.registerMetric(slaBreachEvents);
register.registerMetric(apiKeyUsageEvents);
register.registerMetric(dataTransferEvents);
register.registerMetric(dbConnectionPool);
register.registerMetric(queueDepth);
register.registerMetric(queueProcessedTotal);
register.registerMetric(paymentProcessingTime);
register.registerMetric(paymentErrors);
register.registerMetric(activeSessions);
register.registerMetric(apiResponseSize);

/**
 * Middleware to collect HTTP metrics
 */
export const metricsMiddleware = (serviceName: string) => {
	return (req: Request, res: Response, next: NextFunction) => {
		const start = process.hrtime.bigint();
		activeConnections.labels(serviceName).inc();
		res.on('finish', () => {
			const end = process.hrtime.bigint();
			const duration = Number(end - start) / 1e9;
			const labels = {
				method: req.method,
				endpoint: req.route?.path || req.path,
				status_code: res.statusCode.toString(),
				status: `${Math.floor(res.statusCode / 100)}xx`,
				service: serviceName
			};
			httpRequestDuration.labels(labels).observe(duration);
			httpRequestsTotal.labels(labels).inc();
			activeConnections.labels(serviceName).dec();
		});
		next();
	};
};

/**
 * Get metrics endpoint handler
 */
export const getMetricsHandler = async (req: Request, res: Response) => {
	try {
		res.set('Content-Type', register.contentType);
		const metrics = await register.metrics();
		res.end(metrics);
	} catch (error) {
		res.status(500).end(error instanceof Error ? error.message : 'Unknown error');
	}
};

