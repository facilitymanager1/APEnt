// Feedback capture types and interfaces
export interface FeedbackBase {
  id: string;
  userId: string;
  sessionId: string;
  timestamp: Date;
  page: string;
  userAgent: string;
  context: {
    feature: string;
    action: string;
    metadata?: Record<string, any>;
  };
}

export interface QuickFeedback extends FeedbackBase {
  type: 'quick';
  rating: 'thumbs_up' | 'thumbs_down';
  category?: 'bug' | 'feature' | 'usability' | 'performance' | 'other';
}

export interface DetailedFeedback extends FeedbackBase {
  type: 'detailed';
  rating: 1 | 2 | 3 | 4 | 5;
  title: string;
  description: string;
  category: 'bug' | 'feature' | 'usability' | 'performance' | 'other';
  severity?: 'low' | 'medium' | 'high' | 'critical';
  attachments?: string[];
}

export interface BugReport extends FeedbackBase {
  type: 'bug';
  title: string;
  description: string;
  stepsToReproduce: string[];
  expectedBehavior: string;
  actualBehavior: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  environment: {
    browser: string;
    version: string;
    os: string;
    screenResolution: string;
  };
  attachments?: string[];
  consoleErrors?: string[];
}

export interface FeatureRequest extends FeedbackBase {
  type: 'feature';
  title: string;
  description: string;
  businessValue: string;
  userStory: string;
  acceptanceCriteria: string[];
  priority: 'low' | 'medium' | 'high' | 'critical';
  estimatedEffort?: 'xs' | 's' | 'm' | 'l' | 'xl' | 'xxl';
}

export type Feedback = QuickFeedback | DetailedFeedback | BugReport | FeatureRequest;

// Feedback processing pipeline types
export interface FeedbackAnalysis {
  sentiment: 'positive' | 'negative' | 'neutral';
  confidence: number;
  keywords: string[];
  category: string;
  subcategory?: string;
  priority: number;
  businessImpact: 'low' | 'medium' | 'high' | 'critical';
}

export interface RCATicket {
  id: string;
  feedbackId: string;
  title: string;
  description: string;
  rootCause?: string;
  resolution?: string;
  status: 'open' | 'investigating' | 'resolved' | 'closed';
  assignee?: string;
  createdAt: Date;
  updatedAt: Date;
  relatedFeedback: string[];
}

export interface BacklogItem {
  id: string;
  feedbackIds: string[];
  title: string;
  description: string;
  type: 'bug' | 'feature' | 'enhancement' | 'technical_debt';
  priority: 'low' | 'medium' | 'high' | 'critical';
  status: 'proposed' | 'approved' | 'in_progress' | 'testing' | 'done';
  estimate: number;
  businessValue: number;
  userImpact: number;
  createdAt: Date;
  updatedAt: Date;
}
