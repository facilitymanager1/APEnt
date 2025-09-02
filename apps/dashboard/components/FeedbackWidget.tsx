import React, { useState, useEffect } from 'react';
import { 
  ThumbUpIcon, 
  ThumbDownIcon, 
  ChatBubbleLeftIcon,
  BugAntIcon,
  LightBulbIcon,
  XMarkIcon 
} from '@heroicons/react/24/outline';
import { motion, AnimatePresence } from 'framer-motion';
import { Feedback, QuickFeedback, DetailedFeedback, BugReport, FeatureRequest } from '@apent/shared';

interface FeedbackWidgetProps {
  page: string;
  feature: string;
  action?: string;
  position?: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
  theme?: 'light' | 'dark';
  onFeedbackSubmit?: (feedback: Feedback) => void;
}

const FeedbackWidget: React.FC<FeedbackWidgetProps> = ({
  page,
  feature,
  action = 'general',
  position = 'bottom-right',
  theme = 'light',
  onFeedbackSubmit
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [feedbackType, setFeedbackType] = useState<'quick' | 'detailed' | 'bug' | 'feature' | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // Quick feedback state
  const [quickRating, setQuickRating] = useState<'thumbs_up' | 'thumbs_down' | null>(null);
  const [quickCategory, setQuickCategory] = useState<string>('');

  // Detailed feedback state
  const [detailedForm, setDetailedForm] = useState({
    rating: 5,
    title: '',
    description: '',
    category: 'other' as const,
    severity: 'medium' as const
  });

  // Bug report state
  const [bugForm, setBugForm] = useState({
    title: '',
    description: '',
    stepsToReproduce: [''],
    expectedBehavior: '',
    actualBehavior: '',
    severity: 'medium' as const,
    priority: 'medium' as const
  });

  // Feature request state
  const [featureForm, setFeatureForm] = useState({
    title: '',
    description: '',
    businessValue: '',
    userStory: '',
    acceptanceCriteria: [''],
    priority: 'medium' as const
  });

  const positionClasses = {
    'bottom-right': 'bottom-4 right-4',
    'bottom-left': 'bottom-4 left-4',
    'top-right': 'top-4 right-4',
    'top-left': 'top-4 left-4'
  };

  const themeClasses = {
    light: 'bg-white text-gray-900 border-gray-200',
    dark: 'bg-gray-800 text-white border-gray-600'
  };

  useEffect(() => {
    // Collect user environment data
    const collectEnvironmentData = () => ({
      browser: navigator.userAgent.split(' ').pop() || 'unknown',
      version: navigator.appVersion,
      os: navigator.platform,
      screenResolution: `${screen.width}x${screen.height}`
    });

    if (typeof window !== 'undefined') {
      window.feedbackEnvironment = collectEnvironmentData();
    }
  }, []);

  const generateFeedbackBase = (): Omit<Feedback, 'type' | 'rating'> => ({
    id: `feedback_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    userId: getCurrentUserId(),
    sessionId: getSessionId(),
    timestamp: new Date(),
    page,
    userAgent: navigator.userAgent,
    context: {
      feature,
      action,
      metadata: {
        viewport: `${window.innerWidth}x${window.innerHeight}`,
        url: window.location.href,
        referrer: document.referrer
      }
    }
  });

  const handleQuickFeedback = async (rating: 'thumbs_up' | 'thumbs_down') => {
    setIsSubmitting(true);
    
    const feedback: QuickFeedback = {
      ...generateFeedbackBase(),
      type: 'quick',
      rating,
      category: quickCategory as any
    };

    await submitFeedback(feedback);
    setQuickRating(rating);
    setSubmitted(true);
    
    // Auto-close after success
    setTimeout(() => {
      setIsOpen(false);
      resetForm();
    }, 2000);
  };

  const handleDetailedSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    const feedback: DetailedFeedback = {
      ...generateFeedbackBase(),
      type: 'detailed',
      rating: detailedForm.rating as any,
      title: detailedForm.title,
      description: detailedForm.description,
      category: detailedForm.category,
      severity: detailedForm.severity
    };

    await submitFeedback(feedback);
    setSubmitted(true);
    
    setTimeout(() => {
      setIsOpen(false);
      resetForm();
    }, 2000);
  };

  const handleBugSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    const feedback: BugReport = {
      ...generateFeedbackBase(),
      type: 'bug',
      title: bugForm.title,
      description: bugForm.description,
      stepsToReproduce: bugForm.stepsToReproduce.filter(step => step.trim()),
      expectedBehavior: bugForm.expectedBehavior,
      actualBehavior: bugForm.actualBehavior,
      severity: bugForm.severity,
      priority: bugForm.priority,
      environment: (window as any).feedbackEnvironment || {},
      consoleErrors: getConsoleErrors()
    };

    await submitFeedback(feedback);
    setSubmitted(true);
    
    setTimeout(() => {
      setIsOpen(false);
      resetForm();
    }, 2000);
  };

  const handleFeatureSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    const feedback: FeatureRequest = {
      ...generateFeedbackBase(),
      type: 'feature',
      title: featureForm.title,
      description: featureForm.description,
      businessValue: featureForm.businessValue,
      userStory: featureForm.userStory,
      acceptanceCriteria: featureForm.acceptanceCriteria.filter(criteria => criteria.trim()),
      priority: featureForm.priority
    };

    await submitFeedback(feedback);
    setSubmitted(true);
    
    setTimeout(() => {
      setIsOpen(false);
      resetForm();
    }, 2000);
  };

  const submitFeedback = async (feedback: Feedback) => {
    try {
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${getAuthToken()}`
        },
        body: JSON.stringify(feedback)
      });

      if (!response.ok) {
        throw new Error('Failed to submit feedback');
      }

      onFeedbackSubmit?.(feedback);
    } catch (error) {
      console.error('Error submitting feedback:', error);
      // Show error message to user
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFeedbackType(null);
    setQuickRating(null);
    setQuickCategory('');
    setDetailedForm({
      rating: 5,
      title: '',
      description: '',
      category: 'other',
      severity: 'medium'
    });
    setBugForm({
      title: '',
      description: '',
      stepsToReproduce: [''],
      expectedBehavior: '',
      actualBehavior: '',
      severity: 'medium',
      priority: 'medium'
    });
    setFeatureForm({
      title: '',
      description: '',
      businessValue: '',
      userStory: '',
      acceptanceCriteria: [''],
      priority: 'medium'
    });
    setSubmitted(false);
  };

  const addStep = (steps: string[], setSteps: (steps: string[]) => void) => {
    setSteps([...steps, '']);
  };

  const updateStep = (index: number, value: string, steps: string[], setSteps: (steps: string[]) => void) => {
    const newSteps = [...steps];
    newSteps[index] = value;
    setSteps(newSteps);
  };

  const removeStep = (index: number, steps: string[], setSteps: (steps: string[]) => void) => {
    setSteps(steps.filter((_, i) => i !== index));
  };

  return (
    <div className={`fixed ${positionClasses[position]} z-50`}>
      {/* Feedback Button */}
      {!isOpen && (
        <motion.button
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setIsOpen(true)}
          className={`
            px-4 py-2 rounded-full shadow-lg border-2 transition-all duration-200
            ${themeClasses[theme]} hover:shadow-xl
          `}
        >
          <ChatBubbleLeftIcon className="w-5 h-5 inline mr-2" />
          Feedback
        </motion.button>
      )}

      {/* Feedback Modal */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: 20 }}
            className={`
              w-96 max-h-96 overflow-y-auto rounded-lg shadow-xl border-2 p-6
              ${themeClasses[theme]}
            `}
          >
            {/* Header */}
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold">Share Your Feedback</h3>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>

            {submitted ? (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-center py-4"
              >
                <div className="text-green-500 text-4xl mb-2">✓</div>
                <p className="text-lg font-medium">Thank you for your feedback!</p>
                <p className="text-sm opacity-75">We appreciate your input.</p>
              </motion.div>
            ) : !feedbackType ? (
              <div className="space-y-3">
                {/* Quick Feedback */}
                <div className="flex justify-center space-x-4 pb-4 border-b">
                  <button
                    onClick={() => handleQuickFeedback('thumbs_up')}
                    disabled={isSubmitting}
                    className="flex flex-col items-center p-3 rounded-lg hover:bg-green-50 dark:hover:bg-green-900/20 transition-colors"
                  >
                    <ThumbUpIcon className="w-8 h-8 text-green-500" />
                    <span className="text-sm mt-1">Good</span>
                  </button>
                  <button
                    onClick={() => handleQuickFeedback('thumbs_down')}
                    disabled={isSubmitting}
                    className="flex flex-col items-center p-3 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                  >
                    <ThumbDownIcon className="w-8 h-8 text-red-500" />
                    <span className="text-sm mt-1">Issues</span>
                  </button>
                </div>

                {/* Detailed Options */}
                <div className="space-y-2">
                  <button
                    onClick={() => setFeedbackType('detailed')}
                    className="w-full flex items-center p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors text-left"
                  >
                    <ChatBubbleLeftIcon className="w-5 h-5 mr-3" />
                    <div>
                      <div className="font-medium">Detailed Feedback</div>
                      <div className="text-sm opacity-75">Share detailed thoughts</div>
                    </div>
                  </button>

                  <button
                    onClick={() => setFeedbackType('bug')}
                    className="w-full flex items-center p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors text-left"
                  >
                    <BugAntIcon className="w-5 h-5 mr-3 text-red-500" />
                    <div>
                      <div className="font-medium">Report a Bug</div>
                      <div className="text-sm opacity-75">Something isn't working</div>
                    </div>
                  </button>

                  <button
                    onClick={() => setFeedbackType('feature')}
                    className="w-full flex items-center p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors text-left"
                  >
                    <LightBulbIcon className="w-5 h-5 mr-3 text-blue-500" />
                    <div>
                      <div className="font-medium">Request Feature</div>
                      <div className="text-sm opacity-75">Suggest an improvement</div>
                    </div>
                  </button>
                </div>
              </div>
            ) : feedbackType === 'detailed' ? (
              <form onSubmit={handleDetailedSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Rating</label>
                  <div className="flex space-x-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setDetailedForm({...detailedForm, rating: star as any})}
                        className={`text-2xl ${star <= detailedForm.rating ? 'text-yellow-400' : 'text-gray-300'}`}
                      >
                        ★
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Title</label>
                  <input
                    type="text"
                    value={detailedForm.title}
                    onChange={(e) => setDetailedForm({...detailedForm, title: e.target.value})}
                    className="w-full p-2 border rounded-md"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Description</label>
                  <textarea
                    value={detailedForm.description}
                    onChange={(e) => setDetailedForm({...detailedForm, description: e.target.value})}
                    className="w-full p-2 border rounded-md h-24"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Category</label>
                  <select
                    value={detailedForm.category}
                    onChange={(e) => setDetailedForm({...detailedForm, category: e.target.value as any})}
                    className="w-full p-2 border rounded-md"
                  >
                    <option value="usability">Usability</option>
                    <option value="performance">Performance</option>
                    <option value="feature">Feature</option>
                    <option value="bug">Bug</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div className="flex space-x-2">
                  <button
                    type="button"
                    onClick={() => setFeedbackType(null)}
                    className="flex-1 px-4 py-2 border rounded-md hover:bg-gray-50 dark:hover:bg-gray-700"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 disabled:opacity-50"
                  >
                    {isSubmitting ? 'Submitting...' : 'Submit'}
                  </button>
                </div>
              </form>
            ) : feedbackType === 'bug' ? (
              <form onSubmit={handleBugSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Bug Title</label>
                  <input
                    type="text"
                    value={bugForm.title}
                    onChange={(e) => setBugForm({...bugForm, title: e.target.value})}
                    className="w-full p-2 border rounded-md"
                    placeholder="Brief description of the issue"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Description</label>
                  <textarea
                    value={bugForm.description}
                    onChange={(e) => setBugForm({...bugForm, description: e.target.value})}
                    className="w-full p-2 border rounded-md h-20"
                    placeholder="Detailed description of the issue"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Steps to Reproduce</label>
                  {bugForm.stepsToReproduce.map((step, index) => (
                    <div key={index} className="flex mb-2">
                      <input
                        type="text"
                        value={step}
                        onChange={(e) => updateStep(index, e.target.value, bugForm.stepsToReproduce, (steps) => setBugForm({...bugForm, stepsToReproduce: steps}))}
                        className="flex-1 p-2 border rounded-md mr-2"
                        placeholder={`Step ${index + 1}`}
                      />
                      {bugForm.stepsToReproduce.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeStep(index, bugForm.stepsToReproduce, (steps) => setBugForm({...bugForm, stepsToReproduce: steps}))}
                          className="px-2 py-2 text-red-500 hover:bg-red-50 rounded"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => addStep(bugForm.stepsToReproduce, (steps) => setBugForm({...bugForm, stepsToReproduce: steps}))}
                    className="text-sm text-blue-500 hover:underline"
                  >
                    + Add Step
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">Severity</label>
                    <select
                      value={bugForm.severity}
                      onChange={(e) => setBugForm({...bugForm, severity: e.target.value as any})}
                      className="w-full p-2 border rounded-md"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="critical">Critical</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">Priority</label>
                    <select
                      value={bugForm.priority}
                      onChange={(e) => setBugForm({...bugForm, priority: e.target.value as any})}
                      className="w-full p-2 border rounded-md"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                    </select>
                  </div>
                </div>

                <div className="flex space-x-2">
                  <button
                    type="button"
                    onClick={() => setFeedbackType(null)}
                    className="flex-1 px-4 py-2 border rounded-md hover:bg-gray-50 dark:hover:bg-gray-700"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 px-4 py-2 bg-red-500 text-white rounded-md hover:bg-red-600 disabled:opacity-50"
                  >
                    {isSubmitting ? 'Submitting...' : 'Report Bug'}
                  </button>
                </div>
              </form>
            ) : feedbackType === 'feature' ? (
              <form onSubmit={handleFeatureSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Feature Title</label>
                  <input
                    type="text"
                    value={featureForm.title}
                    onChange={(e) => setFeatureForm({...featureForm, title: e.target.value})}
                    className="w-full p-2 border rounded-md"
                    placeholder="Brief name for the feature"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Description</label>
                  <textarea
                    value={featureForm.description}
                    onChange={(e) => setFeatureForm({...featureForm, description: e.target.value})}
                    className="w-full p-2 border rounded-md h-20"
                    placeholder="What would you like to see?"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Business Value</label>
                  <textarea
                    value={featureForm.businessValue}
                    onChange={(e) => setFeatureForm({...featureForm, businessValue: e.target.value})}
                    className="w-full p-2 border rounded-md h-16"
                    placeholder="How would this benefit the business?"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">User Story</label>
                  <input
                    type="text"
                    value={featureForm.userStory}
                    onChange={(e) => setFeatureForm({...featureForm, userStory: e.target.value})}
                    className="w-full p-2 border rounded-md"
                    placeholder="As a [user], I want [feature] so that [benefit]"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Priority</label>
                  <select
                    value={featureForm.priority}
                    onChange={(e) => setFeatureForm({...featureForm, priority: e.target.value as any})}
                    className="w-full p-2 border rounded-md"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>

                <div className="flex space-x-2">
                  <button
                    type="button"
                    onClick={() => setFeedbackType(null)}
                    className="flex-1 px-4 py-2 border rounded-md hover:bg-gray-50 dark:hover:bg-gray-700"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 disabled:opacity-50"
                  >
                    {isSubmitting ? 'Submitting...' : 'Submit Request'}
                  </button>
                </div>
              </form>
            ) : null}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

// Utility functions
const getCurrentUserId = (): string => {
  // Get from auth context or JWT token
  return 'current_user_id';
};

const getSessionId = (): string => {
  // Generate or retrieve session ID
  return sessionStorage.getItem('sessionId') || 'session_' + Date.now();
};

const getAuthToken = (): string => {
  // Get from auth context or localStorage
  return localStorage.getItem('authToken') || '';
};

const getConsoleErrors = (): string[] => {
  // Capture recent console errors
  return (window as any).recentErrors || [];
};

export default FeedbackWidget;
