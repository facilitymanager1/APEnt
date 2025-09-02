-- Feedback Management Database Schema
-- APEnt System Feedback, RCA, and Backlog Management

-- Enable UUID extension for generating unique IDs
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================
-- FEEDBACK TABLES
-- =============================================

-- Main feedback table
CREATE TABLE feedback (
    id VARCHAR(255) PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL,
    session_id VARCHAR(255) NOT NULL,
    type VARCHAR(50) NOT NULL CHECK (type IN ('quick', 'detailed', 'bug', 'feature')),
    timestamp TIMESTAMP WITH TIME ZONE NOT NULL,
    page VARCHAR(255) NOT NULL,
    user_agent TEXT,
    context JSONB NOT NULL,
    
    -- Quick feedback fields
    rating VARCHAR(20), -- 'thumbs_up', 'thumbs_down', or 1-5 scale
    
    -- Detailed feedback fields
    title VARCHAR(500),
    description TEXT,
    category VARCHAR(100),
    severity VARCHAR(20) CHECK (severity IN ('low', 'medium', 'high', 'critical')),
    priority VARCHAR(20) CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
    
    -- Feature request fields
    business_value TEXT,
    user_story TEXT,
    acceptance_criteria JSONB,
    
    -- Bug report fields
    steps_to_reproduce JSONB,
    expected_behavior TEXT,
    actual_behavior TEXT,
    environment JSONB,
    console_errors JSONB,
    
    -- Common fields
    attachments JSONB,
    processing_status VARCHAR(50) DEFAULT 'pending' CHECK (processing_status IN ('pending', 'processing', 'processed', 'failed')),
    processing_error TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for feedback table
CREATE INDEX idx_feedback_user_id ON feedback(user_id);
CREATE INDEX idx_feedback_type ON feedback(type);
CREATE INDEX idx_feedback_timestamp ON feedback(timestamp);
CREATE INDEX idx_feedback_page ON feedback(page);
CREATE INDEX idx_feedback_processing_status ON feedback(processing_status);
CREATE INDEX idx_feedback_context_feature ON feedback USING GIN ((context->>'feature'));
CREATE INDEX idx_feedback_created_at ON feedback(created_at);

-- Feedback tags for categorization
CREATE TABLE feedback_tags (
    id SERIAL PRIMARY KEY,
    feedback_id VARCHAR(255) NOT NULL REFERENCES feedback(id) ON DELETE CASCADE,
    tag VARCHAR(100) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_feedback_tags_feedback_id ON feedback_tags(feedback_id);
CREATE INDEX idx_feedback_tags_tag ON feedback_tags(tag);
CREATE UNIQUE INDEX idx_feedback_tags_unique ON feedback_tags(feedback_id, tag);

-- Feedback analysis results
CREATE TABLE feedback_analysis (
    id SERIAL PRIMARY KEY,
    feedback_id VARCHAR(255) NOT NULL REFERENCES feedback(id) ON DELETE CASCADE,
    sentiment VARCHAR(20) NOT NULL CHECK (sentiment IN ('positive', 'negative', 'neutral')),
    confidence DECIMAL(5,4) NOT NULL CHECK (confidence >= 0 AND confidence <= 1),
    keywords JSONB NOT NULL,
    category VARCHAR(100) NOT NULL,
    subcategory VARCHAR(100),
    priority INTEGER NOT NULL CHECK (priority >= 0 AND priority <= 100),
    business_impact VARCHAR(20) NOT NULL CHECK (business_impact IN ('low', 'medium', 'high', 'critical')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(feedback_id)
);

CREATE INDEX idx_feedback_analysis_feedback_id ON feedback_analysis(feedback_id);
CREATE INDEX idx_feedback_analysis_sentiment ON feedback_analysis(sentiment);
CREATE INDEX idx_feedback_analysis_category ON feedback_analysis(category);
CREATE INDEX idx_feedback_analysis_business_impact ON feedback_analysis(business_impact);
CREATE INDEX idx_feedback_analysis_keywords ON feedback_analysis USING GIN (keywords);

-- Feedback responses from admin/support team
CREATE TABLE feedback_responses (
    id SERIAL PRIMARY KEY,
    feedback_id VARCHAR(255) NOT NULL REFERENCES feedback(id) ON DELETE CASCADE,
    responder_id VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'acknowledged' CHECK (status IN ('acknowledged', 'in_progress', 'resolved', 'closed')),
    internal_notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_feedback_responses_feedback_id ON feedback_responses(feedback_id);
CREATE INDEX idx_feedback_responses_responder_id ON feedback_responses(responder_id);
CREATE INDEX idx_feedback_responses_status ON feedback_responses(status);

-- =============================================
-- RCA (ROOT CAUSE ANALYSIS) TABLES
-- =============================================

-- RCA tickets for tracking issues
CREATE TABLE rca_tickets (
    id VARCHAR(255) PRIMARY KEY,
    feedback_id VARCHAR(255) NOT NULL REFERENCES feedback(id),
    title VARCHAR(500) NOT NULL,
    description TEXT NOT NULL,
    root_cause TEXT,
    resolution TEXT,
    status VARCHAR(50) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'investigating', 'resolved', 'closed')),
    assignee VARCHAR(255),
    priority VARCHAR(20) DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'critical')),
    related_feedback JSONB DEFAULT '[]'::jsonb,
    estimated_effort INTEGER, -- in hours
    actual_effort INTEGER, -- in hours
    resolved_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by VARCHAR(255),
    updated_by VARCHAR(255)
);

CREATE INDEX idx_rca_tickets_feedback_id ON rca_tickets(feedback_id);
CREATE INDEX idx_rca_tickets_status ON rca_tickets(status);
CREATE INDEX idx_rca_tickets_assignee ON rca_tickets(assignee);
CREATE INDEX idx_rca_tickets_priority ON rca_tickets(priority);
CREATE INDEX idx_rca_tickets_created_at ON rca_tickets(created_at);

-- Many-to-many relationship between RCA tickets and feedback
CREATE TABLE rca_ticket_feedback (
    id SERIAL PRIMARY KEY,
    ticket_id VARCHAR(255) NOT NULL REFERENCES rca_tickets(id) ON DELETE CASCADE,
    feedback_id VARCHAR(255) NOT NULL REFERENCES feedback(id) ON DELETE CASCADE,
    linked_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    linked_by VARCHAR(255),
    UNIQUE(ticket_id, feedback_id)
);

CREATE INDEX idx_rca_ticket_feedback_ticket_id ON rca_ticket_feedback(ticket_id);
CREATE INDEX idx_rca_ticket_feedback_feedback_id ON rca_ticket_feedback(feedback_id);

-- RCA ticket history for audit trail
CREATE TABLE rca_ticket_history (
    id SERIAL PRIMARY KEY,
    ticket_id VARCHAR(255) NOT NULL REFERENCES rca_tickets(id) ON DELETE CASCADE,
    changed_by VARCHAR(255) NOT NULL,
    change_type VARCHAR(100) NOT NULL,
    old_value TEXT,
    new_value TEXT,
    comment TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_rca_ticket_history_ticket_id ON rca_ticket_history(ticket_id);
CREATE INDEX idx_rca_ticket_history_created_at ON rca_ticket_history(created_at);

-- =============================================
-- PRODUCT BACKLOG TABLES
-- =============================================

-- Product backlog items
CREATE TABLE backlog_items (
    id VARCHAR(255) PRIMARY KEY,
    feedback_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    title VARCHAR(500) NOT NULL,
    description TEXT NOT NULL,
    type VARCHAR(50) NOT NULL CHECK (type IN ('bug', 'feature', 'enhancement', 'technical_debt')),
    priority VARCHAR(20) NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'critical')),
    priority_score DECIMAL(10,2) DEFAULT 0, -- Calculated priority score
    status VARCHAR(50) NOT NULL DEFAULT 'proposed' CHECK (status IN ('proposed', 'approved', 'in_progress', 'testing', 'done')),
    estimate INTEGER NOT NULL DEFAULT 5, -- Story points
    business_value INTEGER NOT NULL DEFAULT 50 CHECK (business_value >= 0 AND business_value <= 100),
    user_impact INTEGER NOT NULL DEFAULT 50 CHECK (user_impact >= 0 AND user_impact <= 100),
    technical_complexity INTEGER DEFAULT 50 CHECK (technical_complexity >= 0 AND technical_complexity <= 100),
    assignee VARCHAR(255),
    epic VARCHAR(255),
    sprint VARCHAR(255),
    labels JSONB DEFAULT '[]'::jsonb,
    acceptance_criteria JSONB DEFAULT '[]'::jsonb,
    dependencies JSONB DEFAULT '[]'::jsonb,
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by VARCHAR(255),
    updated_by VARCHAR(255)
);

CREATE INDEX idx_backlog_items_type ON backlog_items(type);
CREATE INDEX idx_backlog_items_priority ON backlog_items(priority);
CREATE INDEX idx_backlog_items_status ON backlog_items(status);
CREATE INDEX idx_backlog_items_assignee ON backlog_items(assignee);
CREATE INDEX idx_backlog_items_priority_score ON backlog_items(priority_score DESC);
CREATE INDEX idx_backlog_items_created_at ON backlog_items(created_at);
CREATE INDEX idx_backlog_items_feedback_ids ON backlog_items USING GIN (feedback_ids);

-- Many-to-many relationship between backlog items and feedback
CREATE TABLE backlog_item_feedback (
    id SERIAL PRIMARY KEY,
    backlog_item_id VARCHAR(255) NOT NULL REFERENCES backlog_items(id) ON DELETE CASCADE,
    feedback_id VARCHAR(255) NOT NULL REFERENCES feedback(id) ON DELETE CASCADE,
    linked_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    linked_by VARCHAR(255),
    UNIQUE(backlog_item_id, feedback_id)
);

CREATE INDEX idx_backlog_item_feedback_item_id ON backlog_item_feedback(backlog_item_id);
CREATE INDEX idx_backlog_item_feedback_feedback_id ON backlog_item_feedback(feedback_id);

-- Backlog item history for audit trail
CREATE TABLE backlog_item_history (
    id SERIAL PRIMARY KEY,
    item_id VARCHAR(255) NOT NULL REFERENCES backlog_items(id) ON DELETE CASCADE,
    changed_by VARCHAR(255) NOT NULL,
    change_type VARCHAR(100) NOT NULL,
    old_value TEXT,
    new_value TEXT,
    comment TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_backlog_item_history_item_id ON backlog_item_history(item_id);
CREATE INDEX idx_backlog_item_history_created_at ON backlog_item_history(created_at);

-- =============================================
-- NOTIFICATION TABLES
-- =============================================

-- Notification queue for feedback-related notifications
CREATE TABLE feedback_notifications (
    id SERIAL PRIMARY KEY,
    recipient_id VARCHAR(255) NOT NULL,
    recipient_email VARCHAR(255),
    notification_type VARCHAR(100) NOT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    data JSONB DEFAULT '{}'::jsonb,
    channel VARCHAR(50) NOT NULL DEFAULT 'email' CHECK (channel IN ('email', 'sms', 'push', 'slack')),
    status VARCHAR(50) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed', 'cancelled')),
    priority INTEGER DEFAULT 5 CHECK (priority >= 1 AND priority <= 10),
    scheduled_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    sent_at TIMESTAMP WITH TIME ZONE,
    error_message TEXT,
    attempts INTEGER DEFAULT 0,
    max_attempts INTEGER DEFAULT 3,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_feedback_notifications_recipient_id ON feedback_notifications(recipient_id);
CREATE INDEX idx_feedback_notifications_status ON feedback_notifications(status);
CREATE INDEX idx_feedback_notifications_scheduled_at ON feedback_notifications(scheduled_at);
CREATE INDEX idx_feedback_notifications_priority ON feedback_notifications(priority DESC);

-- =============================================
-- ANALYTICS AND REPORTING VIEWS
-- =============================================

-- Feedback analytics view
CREATE VIEW feedback_analytics AS
SELECT 
    f.id,
    f.type,
    f.page,
    f.context->>'feature' as feature,
    f.created_at,
    fa.sentiment,
    fa.business_impact,
    fa.category,
    fa.priority as analysis_priority,
    CASE 
        WHEN fr.id IS NOT NULL THEN 'responded'
        WHEN f.processing_status = 'processed' THEN 'processed'
        ELSE f.processing_status
    END as current_status
FROM feedback f
LEFT JOIN feedback_analysis fa ON f.id = fa.feedback_id
LEFT JOIN feedback_responses fr ON f.id = fr.feedback_id;

-- RCA metrics view  
CREATE VIEW rca_metrics AS
SELECT 
    rt.id,
    rt.status,
    rt.priority,
    rt.assignee,
    rt.created_at,
    rt.resolved_at,
    EXTRACT(EPOCH FROM (COALESCE(rt.resolved_at, NOW()) - rt.created_at))/3600 as hours_open,
    COUNT(rtf.feedback_id) as related_feedback_count,
    fa.business_impact
FROM rca_tickets rt
LEFT JOIN rca_ticket_feedback rtf ON rt.id = rtf.ticket_id
LEFT JOIN feedback f ON rt.feedback_id = f.id
LEFT JOIN feedback_analysis fa ON f.id = fa.feedback_id
GROUP BY rt.id, rt.status, rt.priority, rt.assignee, rt.created_at, rt.resolved_at, fa.business_impact;

-- Backlog metrics view
CREATE VIEW backlog_metrics AS
SELECT 
    bi.id,
    bi.type,
    bi.priority,
    bi.status,
    bi.estimate,
    bi.business_value,
    bi.user_impact,
    bi.priority_score,
    bi.created_at,
    bi.completed_at,
    COUNT(bif.feedback_id) as feedback_count,
    array_agg(DISTINCT f.type) as feedback_types
FROM backlog_items bi
LEFT JOIN backlog_item_feedback bif ON bi.id = bif.backlog_item_id
LEFT JOIN feedback f ON bif.feedback_id = f.id
GROUP BY bi.id, bi.type, bi.priority, bi.status, bi.estimate, bi.business_value, 
         bi.user_impact, bi.priority_score, bi.created_at, bi.completed_at;

-- =============================================
-- FUNCTIONS AND TRIGGERS
-- =============================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply updated_at trigger to all relevant tables
CREATE TRIGGER update_feedback_updated_at BEFORE UPDATE ON feedback
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_feedback_analysis_updated_at BEFORE UPDATE ON feedback_analysis
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_rca_tickets_updated_at BEFORE UPDATE ON rca_tickets
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_backlog_items_updated_at BEFORE UPDATE ON backlog_items
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_feedback_notifications_updated_at BEFORE UPDATE ON feedback_notifications
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to automatically prioritize backlog items
CREATE OR REPLACE FUNCTION calculate_priority_score()
RETURNS TRIGGER AS $$
BEGIN
    NEW.priority_score = (
        NEW.business_value * 0.4 +
        NEW.user_impact * 0.3 +
        (CASE NEW.priority 
            WHEN 'critical' THEN 100
            WHEN 'high' THEN 75
            WHEN 'medium' THEN 50
            WHEN 'low' THEN 25
        END) * 0.2 +
        COALESCE(NEW.technical_complexity, 50) * 0.1
    );
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply priority calculation trigger
CREATE TRIGGER calculate_backlog_priority BEFORE INSERT OR UPDATE ON backlog_items
    FOR EACH ROW EXECUTE FUNCTION calculate_priority_score();

-- =============================================
-- INITIAL DATA AND CONFIGURATION
-- =============================================

-- Insert default notification templates (optional)
-- These would be used by the notification service
INSERT INTO feedback_notifications (
    recipient_id, notification_type, title, message, status, created_at
) VALUES 
('system', 'feedback_acknowledgment', 'Thank you for your feedback!', 
 'We have received your feedback and will review it shortly.', 'template', NOW()),
('system', 'rca_created', 'Issue Investigation Started', 
 'We have started investigating the issue you reported.', 'template', NOW()),
('system', 'rca_resolved', 'Issue Resolved', 
 'The issue you reported has been resolved.', 'template', NOW());

-- Add comments for documentation
COMMENT ON TABLE feedback IS 'Main table storing all user feedback submissions';
COMMENT ON TABLE feedback_analysis IS 'AI/ML analysis results for feedback items';
COMMENT ON TABLE rca_tickets IS 'Root Cause Analysis tickets for tracking issues';
COMMENT ON TABLE backlog_items IS 'Product backlog items derived from feedback';
COMMENT ON TABLE feedback_notifications IS 'Queue for feedback-related notifications';

COMMENT ON COLUMN feedback.context IS 'JSON object containing page context, feature info, and metadata';
COMMENT ON COLUMN feedback_analysis.keywords IS 'Array of extracted keywords from feedback text';
COMMENT ON COLUMN rca_tickets.related_feedback IS 'Array of feedback IDs related to this RCA ticket';
COMMENT ON COLUMN backlog_items.priority_score IS 'Calculated priority score based on multiple factors';

-- Grant appropriate permissions (adjust based on your user roles)
-- GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO feedback_app_user;
-- GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO feedback_app_user;
