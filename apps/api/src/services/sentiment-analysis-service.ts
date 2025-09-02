import { logger } from '@apent/common';

export interface SentimentAnalysisResult {
  sentiment: 'positive' | 'negative' | 'neutral';
  confidence: number;
  keywords: string[];
  category: string;
  subcategory?: string;
  businessImpact: 'low' | 'medium' | 'high' | 'critical';
}

export interface SentimentAnalysisService {
  analyzeFeedback(text: string, context?: any): Promise<SentimentAnalysisResult>;
  analyzeKeywords(text: string): string[];
  categorizeFeedback(text: string, type: string): Promise<{ category: string; subcategory?: string }>;
}

export class DefaultSentimentAnalysisService implements SentimentAnalysisService {
  
  // Keyword dictionaries for different categories
  private readonly keywordCategories = {
    ui: ['interface', 'design', 'layout', 'ui', 'ux', 'user interface', 'user experience', 'visual', 'appearance'],
    performance: ['slow', 'fast', 'speed', 'performance', 'loading', 'lag', 'delay', 'responsive'],
    functionality: ['feature', 'function', 'work', 'working', 'broken', 'bug', 'error', 'crash', 'issue'],
    usability: ['easy', 'difficult', 'confusing', 'intuitive', 'user-friendly', 'complex', 'simple'],
    content: ['content', 'text', 'information', 'data', 'message', 'documentation', 'help'],
    navigation: ['navigation', 'menu', 'button', 'link', 'page', 'route', 'redirect', 'flow'],
    accessibility: ['accessibility', 'a11y', 'screen reader', 'keyboard', 'contrast', 'readable'],
    mobile: ['mobile', 'responsive', 'tablet', 'phone', 'touch', 'gesture', 'responsive design'],
    integration: ['integration', 'api', 'sync', 'connection', 'external', 'third-party'],
    security: ['security', 'secure', 'privacy', 'data', 'protection', 'authentication', 'authorization']
  };

  // Sentiment words
  private readonly positiveWords = [
    'good', 'great', 'excellent', 'amazing', 'love', 'like', 'perfect', 'awesome', 
    'fantastic', 'wonderful', 'helpful', 'useful', 'easy', 'intuitive', 'clean',
    'smooth', 'fast', 'efficient', 'reliable', 'stable', 'impressive'
  ];

  private readonly negativeWords = [
    'bad', 'terrible', 'awful', 'hate', 'dislike', 'broken', 'bug', 'error',
    'slow', 'difficult', 'confusing', 'complicated', 'frustrating', 'annoying',
    'crash', 'fail', 'problem', 'issue', 'wrong', 'poor', 'horrible'
  ];

  private readonly businessImpactKeywords = {
    critical: ['crash', 'down', 'broken', 'critical', 'urgent', 'emergency', 'data loss', 'security'],
    high: ['major', 'important', 'blocking', 'significant', 'serious', 'impact', 'revenue'],
    medium: ['improvement', 'enhancement', 'better', 'optimize', 'feature request'],
    low: ['minor', 'cosmetic', 'nice to have', 'suggestion', 'polish']
  };

  async analyzeFeedback(text: string, context?: any): Promise<SentimentAnalysisResult> {
    try {
      // Clean and prepare text
      const cleanText = this.cleanText(text);
      const words = this.tokenize(cleanText);

      // Analyze sentiment
      const sentimentResult = this.analyzeSentiment(words);
      
      // Extract keywords
      const keywords = this.analyzeKeywords(cleanText);
      
      // Categorize feedback
      const categoryResult = await this.categorizeFeedback(cleanText, context?.type || 'general');
      
      // Determine business impact
      const businessImpact = this.determineBusinessImpact(cleanText, context);

      return {
        sentiment: sentimentResult.sentiment,
        confidence: sentimentResult.confidence,
        keywords,
        category: categoryResult.category,
        subcategory: categoryResult.subcategory,
        businessImpact
      };

    } catch (error) {
      logger.error('Failed to analyze feedback sentiment:', error);
      
      // Return default analysis if processing fails
      return {
        sentiment: 'neutral',
        confidence: 0.5,
        keywords: this.analyzeKeywords(text),
        category: 'general',
        businessImpact: 'medium'
      };
    }
  }

  analyzeKeywords(text: string): string[] {
    const cleanText = this.cleanText(text);
    const words = this.tokenize(cleanText);
    
    // Extract meaningful keywords (filter out common words)
    const stopWords = new Set([
      'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
      'by', 'is', 'are', 'was', 'were', 'be', 'been', 'have', 'has', 'had', 'do', 'does',
      'did', 'will', 'would', 'should', 'could', 'can', 'may', 'might', 'must', 'this',
      'that', 'these', 'those', 'i', 'you', 'he', 'she', 'it', 'we', 'they', 'me', 'him',
      'her', 'us', 'them', 'my', 'your', 'his', 'her', 'its', 'our', 'their'
    ]);

    const keywords = words
      .filter(word => word.length > 2 && !stopWords.has(word))
      .filter((word, index, arr) => arr.indexOf(word) === index) // Remove duplicates
      .slice(0, 10); // Limit to top 10 keywords

    return keywords;
  }

  async categorizeFeedback(text: string, type: string): Promise<{ category: string; subcategory?: string }> {
    const cleanText = this.cleanText(text);
    const words = this.tokenize(cleanText);
    
    // Score each category based on keyword matches
    const categoryScores: Record<string, number> = {};
    
    for (const [category, categoryKeywords] of Object.entries(this.keywordCategories)) {
      categoryScores[category] = 0;
      
      for (const keyword of categoryKeywords) {
        const keywordRegex = new RegExp(`\\b${keyword}\\b`, 'gi');
        const matches = cleanText.match(keywordRegex);
        if (matches) {
          categoryScores[category] += matches.length;
        }
      }
    }

    // Find the category with the highest score
    let bestCategory = 'general';
    let highestScore = 0;
    
    for (const [category, score] of Object.entries(categoryScores)) {
      if (score > highestScore) {
        highestScore = score;
        bestCategory = category;
      }
    }

    // If no category scored above 0, use the feedback type as fallback
    if (highestScore === 0) {
      switch (type) {
        case 'bug':
          bestCategory = 'functionality';
          break;
        case 'feature':
          bestCategory = 'functionality';
          break;
        case 'quick':
          bestCategory = 'general';
          break;
        default:
          bestCategory = 'general';
      }
    }

    // Determine subcategory based on specific patterns
    let subcategory: string | undefined;
    if (bestCategory === 'functionality') {
      if (words.some(word => ['bug', 'error', 'broken', 'crash'].includes(word))) {
        subcategory = 'bug_report';
      } else if (words.some(word => ['feature', 'enhancement', 'improvement'].includes(word))) {
        subcategory = 'feature_request';
      }
    } else if (bestCategory === 'performance') {
      if (words.some(word => ['slow', 'lag', 'delay'].includes(word))) {
        subcategory = 'speed_issue';
      } else if (words.some(word => ['loading', 'response'].includes(word))) {
        subcategory = 'loading_issue';
      }
    }

    return {
      category: bestCategory,
      subcategory
    };
  }

  private analyzeSentiment(words: string[]): { sentiment: 'positive' | 'negative' | 'neutral'; confidence: number } {
    let positiveScore = 0;
    let negativeScore = 0;
    
    // Count positive and negative words
    for (const word of words) {
      if (this.positiveWords.includes(word)) {
        positiveScore++;
      } else if (this.negativeWords.includes(word)) {
        negativeScore++;
      }
    }

    // Calculate sentiment
    const totalSentimentWords = positiveScore + negativeScore;
    
    if (totalSentimentWords === 0) {
      return { sentiment: 'neutral', confidence: 0.5 };
    }

    const sentiment = positiveScore > negativeScore ? 'positive' : 
                     negativeScore > positiveScore ? 'negative' : 'neutral';
    
    // Calculate confidence based on the ratio of sentiment words
    const confidence = Math.min(0.95, Math.max(0.51, 
      Math.abs(positiveScore - negativeScore) / Math.max(words.length / 10, 1)
    ));

    return { sentiment, confidence };
  }

  private determineBusinessImpact(text: string, context?: any): 'low' | 'medium' | 'high' | 'critical' {
    const cleanText = this.cleanText(text);
    
    // Check for critical keywords first
    for (const keyword of this.businessImpactKeywords.critical) {
      if (cleanText.includes(keyword)) {
        return 'critical';
      }
    }

    // Check for high impact keywords
    for (const keyword of this.businessImpactKeywords.high) {
      if (cleanText.includes(keyword)) {
        return 'high';
      }
    }

    // Check for low impact keywords
    for (const keyword of this.businessImpactKeywords.low) {
      if (cleanText.includes(keyword)) {
        return 'low';
      }
    }

    // Consider feedback type from context
    if (context?.type === 'bug') {
      // Bug reports are generally medium to high impact
      if (context.severity === 'critical' || context.severity === 'high') {
        return 'high';
      }
      return 'medium';
    }

    if (context?.type === 'feature') {
      // Feature requests are generally low to medium impact
      return 'medium';
    }

    // Default to medium impact
    return 'medium';
  }

  private cleanText(text: string): string {
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ') // Replace punctuation with spaces
      .replace(/\s+/g, ' ') // Normalize whitespace
      .trim();
  }

  private tokenize(text: string): string[] {
    return text.split(/\s+/).filter(word => word.length > 0);
  }

  // Advanced analysis methods that could be enhanced with external services
  
  async getAdvancedSentiment(text: string): Promise<SentimentAnalysisResult> {
    // This method could integrate with external sentiment analysis services
    // like Google Cloud Natural Language API, AWS Comprehend, or Azure Text Analytics
    
    try {
      // For now, fall back to our basic analysis
      return await this.analyzeFeedback(text);
      
      // Example integration with external service:
      /*
      const response = await fetch('https://api.external-sentiment-service.com/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text })
      });
      
      const result = await response.json();
      
      return {
        sentiment: result.sentiment,
        confidence: result.confidence,
        keywords: result.keywords,
        category: result.category,
        subcategory: result.subcategory,
        businessImpact: result.businessImpact
      };
      */
    } catch (error) {
      logger.error('Failed to get advanced sentiment analysis:', error);
      return await this.analyzeFeedback(text);
    }
  }

  async batchAnalyzeFeedback(feedbackItems: Array<{
    id: string;
    text: string;
    context?: any;
  }>): Promise<Array<{
    id: string;
    analysis: SentimentAnalysisResult;
  }>> {
    const results = [];
    
    for (const item of feedbackItems) {
      try {
        const analysis = await this.analyzeFeedback(item.text, item.context);
        results.push({
          id: item.id,
          analysis
        });
      } catch (error) {
        logger.error(`Failed to analyze feedback ${item.id}:`, error);
        results.push({
          id: item.id,
          analysis: {
            sentiment: 'neutral',
            confidence: 0.5,
            keywords: [],
            category: 'general',
            businessImpact: 'medium'
          }
        });
      }
    }
    
    return results;
  }
}
