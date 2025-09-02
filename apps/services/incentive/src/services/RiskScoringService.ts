import { 
  RiskAssessment,
  RiskFlag,
  RiskFactorScore,
  IncentiveTrigger,
  RiskParameters
} from '@apent/shared';
import { logger } from '@apent/common';
import { OrderDetails } from './TriggerEvaluationService';

export interface SelfReferralAnalysis {
  riskScore: number;
  matches: SelfReferralMatch[];
  suspiciousPatterns: string[];
  confidence: number;
}

export interface SelfReferralMatch {
  type: 'address' | 'phone' | 'bank' | 'device' | 'name' | 'pattern';
  similarity: number;
  evidence: any;
  description: string;
}

export interface AnomalyAnalysis {
  isAnomalous: boolean;
  anomalyScore: number;
  anomalyType: 'volume' | 'frequency' | 'pattern' | 'value' | 'time';
  description: string;
  evidence: any;
}

export class RiskScoringService {
  private readonly logger = logger.child({ service: 'risk-scoring' });

  /**
   * Assess the risk of an incentive trigger
   */
  async assessTriggerRisk(trigger: IncentiveTrigger, orderDetails: OrderDetails): Promise<RiskAssessment> {
    try {
      this.logger.info('Assessing trigger risk', { 
        triggerId: trigger.id,
        employeeId: trigger.employeeId,
        amount: trigger.calculatedAmount
      });

      const riskFactors: RiskFactorScore[] = [];
      const riskFlags: RiskFlag[] = [];

      // Get risk parameters from scheme
      const riskParams = trigger.scheme?.riskParameters;
      if (!riskParams) {
        throw new Error('Risk parameters not found in scheme');
      }

      // 1. Self-referral detection
      if (riskParams.selfReferralDetection.enabled) {
        const selfReferralAnalysis = await this.analyzeSelfReferral(trigger, orderDetails, riskParams);
        riskFactors.push({
          factor: 'self_referral',
          score: selfReferralAnalysis.riskScore,
          weight: riskParams.riskScoringWeights.relationshipScore,
          contribution: selfReferralAnalysis.riskScore * riskParams.riskScoringWeights.relationshipScore,
          evidence: selfReferralAnalysis,
          description: `Self-referral risk analysis with ${selfReferralAnalysis.matches.length} potential matches`
        });

        if (selfReferralAnalysis.riskScore > riskParams.selfReferralDetection.threshold) {
          riskFlags.push({
            type: 'self_referral',
            severity: selfReferralAnalysis.riskScore > 80 ? 'critical' : 'high',
            description: `Potential self-referral detected (score: ${selfReferralAnalysis.riskScore})`,
            evidence: selfReferralAnalysis,
            confidence: selfReferralAnalysis.confidence,
            detectedAt: new Date()
          });
        }
      }

      // 2. Transaction amount analysis
      const amountRisk = this.analyzeTransactionAmount(trigger.calculatedAmount, riskParams);
      riskFactors.push({
        factor: 'transaction_amount',
        score: amountRisk.score,
        weight: riskParams.riskScoringWeights.transactionAmount,
        contribution: amountRisk.score * riskParams.riskScoringWeights.transactionAmount,
        evidence: amountRisk.evidence,
        description: amountRisk.description
      });

      // 3. Frequency analysis
      const frequencyAnalysis = await this.analyzeFrequency(trigger.employeeId, orderDetails, riskParams);
      riskFactors.push({
        factor: 'frequency',
        score: frequencyAnalysis.score,
        weight: riskParams.riskScoringWeights.frequency,
        contribution: frequencyAnalysis.score * riskParams.riskScoringWeights.frequency,
        evidence: frequencyAnalysis.evidence,
        description: frequencyAnalysis.description
      });

      if (frequencyAnalysis.isAnomalous) {
        riskFlags.push({
          type: 'anomaly',
          severity: frequencyAnalysis.score > 70 ? 'high' : 'medium',
          description: `Unusual transaction frequency detected`,
          evidence: frequencyAnalysis.evidence,
          confidence: 75,
          detectedAt: new Date()
        });
      }

      // 4. Time pattern analysis
      const timePatternRisk = this.analyzeTimePattern(orderDetails.orderDate, riskParams);
      riskFactors.push({
        factor: 'time_pattern',
        score: timePatternRisk.score,
        weight: riskParams.riskScoringWeights.timePattern,
        contribution: timePatternRisk.score * riskParams.riskScoringWeights.timePattern,
        evidence: timePatternRisk.evidence,
        description: timePatternRisk.description
      });

      // 5. Geolocation analysis
      if (orderDetails.geolocation) {
        const geoRisk = await this.analyzeGeolocation(trigger.employeeId, orderDetails.geolocation, riskParams);
        riskFactors.push({
          factor: 'geolocation',
          score: geoRisk.score,
          weight: riskParams.riskScoringWeights.geolocation,
          contribution: geoRisk.score * riskParams.riskScoringWeights.geolocation,
          evidence: geoRisk.evidence,
          description: geoRisk.description
        });
      }

      // 6. Historical behavior analysis
      const behaviorRisk = await this.analyzeHistoricalBehavior(trigger.employeeId, riskParams);
      riskFactors.push({
        factor: 'historical_behavior',
        score: behaviorRisk.score,
        weight: riskParams.riskScoringWeights.historicalBehavior,
        contribution: behaviorRisk.score * riskParams.riskScoringWeights.historicalBehavior,
        evidence: behaviorRisk.evidence,
        description: behaviorRisk.description
      });

      // 7. Fraud pattern matching
      const fraudPatterns = await this.analyzeForFraudPatterns(trigger, orderDetails, riskParams);
      for (const pattern of fraudPatterns) {
        riskFlags.push({
          type: 'fraud_pattern',
          severity: pattern.severity,
          description: pattern.description,
          evidence: pattern.evidence,
          confidence: pattern.confidence,
          detectedAt: new Date()
        });
      }

      // Calculate overall risk score
      const overallRiskScore = this.calculateOverallRiskScore(riskFactors);
      const riskLevel = this.determineRiskLevel(overallRiskScore);

      // Generate recommendations
      const recommendations = this.generateRecommendations(riskFactors, riskFlags, overallRiskScore);

      const assessment: RiskAssessment = {
        id: this.generateId(),
        triggerId: trigger.id,
        trigger,
        employeeId: trigger.employeeId,
        assessmentDate: new Date(),
        overallRiskScore,
        riskLevel,
        riskFactors,
        riskFlags,
        recommendations,
        actionRequired: overallRiskScore > 50 || riskFlags.some(f => f.severity === 'critical'),
        createdAt: new Date(),
        updatedAt: new Date(),
        createdBy: 'system',
        updatedBy: 'system'
      };

      this.logger.info('Risk assessment completed', {
        triggerId: trigger.id,
        overallRiskScore,
        riskLevel,
        flagsCount: riskFlags.length,
        actionRequired: assessment.actionRequired
      });

      return assessment;
    } catch (error: any) {
      this.logger.error('Failed to assess trigger risk', {
        error: error.message,
        triggerId: trigger.id
      });
      throw error;
    }
  }

  /**
   * Analyze for self-referral patterns
   */
  private async analyzeSelfReferral(
    trigger: IncentiveTrigger,
    orderDetails: OrderDetails,
    riskParams: RiskParameters
  ): Promise<SelfReferralAnalysis> {
    const matches: SelfReferralMatch[] = [];
    const suspiciousPatterns: string[] = [];

    // Get employee and customer data for comparison
    const employeeData = await this.getEmployeeData(trigger.employeeId);
    const customerData = await this.getCustomerData(orderDetails.customerId);

    // Address matching
    if (riskParams.selfReferralDetection.checkAddressMatch && employeeData.address && customerData.address) {
      const addressSimilarity = this.calculateAddressSimilarity(employeeData.address, customerData.address);
      if (addressSimilarity > 0.8) {
        matches.push({
          type: 'address',
          similarity: addressSimilarity,
          evidence: {
            employeeAddress: this.maskSensitiveData(employeeData.address),
            customerAddress: this.maskSensitiveData(customerData.address)
          },
          description: `High address similarity (${Math.round(addressSimilarity * 100)}%)`
        });
      }
    }

    // Phone matching
    if (riskParams.selfReferralDetection.checkPhoneMatch && employeeData.phone && customerData.phone) {
      const phoneSimilarity = this.calculatePhoneSimilarity(employeeData.phone, customerData.phone);
      if (phoneSimilarity > 0.9) {
        matches.push({
          type: 'phone',
          similarity: phoneSimilarity,
          evidence: {
            employeePhone: this.maskPhone(employeeData.phone),
            customerPhone: this.maskPhone(customerData.phone)
          },
          description: `Phone number match detected`
        });
      }
    }

    // Bank details matching
    if (riskParams.selfReferralDetection.checkBankMatch && employeeData.bankDetails && customerData.bankDetails) {
      const bankSimilarity = this.calculateBankDetailsSimilarity(employeeData.bankDetails, customerData.bankDetails);
      if (bankSimilarity > 0.9) {
        matches.push({
          type: 'bank',
          similarity: bankSimilarity,
          evidence: {
            accountMatch: true,
            similarity: bankSimilarity
          },
          description: `Bank account details match`
        });
      }
    }

    // Name similarity (family members)
    if (riskParams.selfReferralDetection.familyNameMatching) {
      const nameSimilarity = this.calculateNameSimilarity(employeeData.name, customerData.name);
      if (nameSimilarity > 0.7) {
        matches.push({
          type: 'name',
          similarity: nameSimilarity,
          evidence: {
            employeeName: this.maskName(employeeData.name),
            customerName: this.maskName(customerData.name)
          },
          description: `High name similarity - possible family relation`
        });
      }
    }

    // Suspicious pattern detection
    if (riskParams.selfReferralDetection.suspiciousPatternDetection) {
      const patterns = this.detectSuspiciousPatterns(trigger, orderDetails, employeeData, customerData);
      suspiciousPatterns.push(...patterns);
    }

    // Calculate overall self-referral risk score
    const riskScore = this.calculateSelfReferralRiskScore(matches, suspiciousPatterns);
    const confidence = matches.length > 0 ? Math.min(90, matches.length * 30) : 0;

    return {
      riskScore,
      matches,
      suspiciousPatterns,
      confidence
    };
  }

  /**
   * Analyze transaction frequency for anomalies
   */
  private async analyzeFrequency(
    employeeId: string,
    orderDetails: OrderDetails,
    riskParams: RiskParameters
  ): Promise<{
    score: number;
    isAnomalous: boolean;
    evidence: any;
    description: string;
  }> {
    // Get recent transaction history
    const recentTransactions = await this.getRecentTransactions(employeeId, 30); // Last 30 days
    const todayTransactions = recentTransactions.filter(t => 
      t.orderDate.toDateString() === orderDetails.orderDate.toDateString()
    );

    const avgDailyTransactions = recentTransactions.length / 30;
    const todayCount = todayTransactions.length;

    // Check if frequency exceeds threshold
    const isAnomalous = todayCount > riskParams.anomalyThresholds.frequencyThreshold ||
                       todayCount > (avgDailyTransactions * riskParams.anomalyThresholds.unusualVolumeMultiplier);

    const score = Math.min(100, (todayCount / riskParams.anomalyThresholds.frequencyThreshold) * 50);

    return {
      score,
      isAnomalous,
      evidence: {
        todayCount,
        avgDailyTransactions,
        threshold: riskParams.anomalyThresholds.frequencyThreshold,
        recentTransactionCount: recentTransactions.length
      },
      description: `Transaction frequency analysis: ${todayCount} transactions today vs avg ${avgDailyTransactions.toFixed(1)}`
    };
  }

  /**
   * Analyze transaction amount for risk
   */
  private analyzeTransactionAmount(amount: number, riskParams: RiskParameters): {
    score: number;
    evidence: any;
    description: string;
  } {
    // Higher amounts carry more risk
    const threshold = riskParams.anomalyThresholds.valueThreshold;
    const score = Math.min(100, (amount / threshold) * 30);

    return {
      score,
      evidence: {
        amount,
        threshold,
        ratio: amount / threshold
      },
      description: `Transaction amount risk: ₹${amount} (threshold: ₹${threshold})`
    };
  }

  /**
   * Analyze time patterns for suspicious activity
   */
  private analyzeTimePattern(orderDate: Date, riskParams: RiskParameters): {
    score: number;
    evidence: any;
    description: string;
  } {
    const hour = orderDate.getHours();
    const dayOfWeek = orderDate.getDay();

    let score = 0;

    // Late night/early morning transactions are more risky
    if (hour < 6 || hour > 23) {
      score += 30;
    }

    // Weekend transactions might be more risky depending on business
    if (dayOfWeek === 0 || dayOfWeek === 6) {
      score += 15;
    }

    return {
      score,
      evidence: {
        hour,
        dayOfWeek,
        timestamp: orderDate.toISOString()
      },
      description: `Time pattern analysis: Hour ${hour}, Day ${dayOfWeek}`
    };
  }

  /**
   * Analyze geolocation for anomalies
   */
  private async analyzeGeolocation(
    employeeId: string,
    geolocation: { latitude: number; longitude: number; address: string },
    riskParams: RiskParameters
  ): Promise<{
    score: number;
    evidence: any;
    description: string;
  }> {
    // Get employee's usual locations
    const usualLocations = await this.getEmployeeUsualLocations(employeeId);
    
    // Calculate distance from usual locations
    let minDistance = Infinity;
    for (const location of usualLocations) {
      const distance = this.calculateDistance(
        geolocation.latitude,
        geolocation.longitude,
        location.latitude,
        location.longitude
      );
      minDistance = Math.min(minDistance, distance);
    }

    // Score based on distance (higher distance = higher risk)
    const score = minDistance > 100 ? Math.min(100, minDistance / 10) : 0;

    return {
      score,
      evidence: {
        currentLocation: this.maskLocation(geolocation),
        minDistanceKm: minDistance,
        usualLocationsCount: usualLocations.length
      },
      description: `Geolocation analysis: ${minDistance.toFixed(1)}km from usual locations`
    };
  }

  /**
   * Analyze historical behavior patterns
   */
  private async analyzeHistoricalBehavior(employeeId: string, riskParams: RiskParameters): Promise<{
    score: number;
    evidence: any;
    description: string;
  }> {
    const history = await this.getEmployeeIncentiveHistory(employeeId);
    
    let score = 0;
    const evidenceFactors = [];

    // Check for previous fraud flags
    const fraudFlags = history.filter(h => h.hadFraudFlag);
    if (fraudFlags.length > 0) {
      score += fraudFlags.length * 25;
      evidenceFactors.push(`${fraudFlags.length} previous fraud flags`);
    }

    // Check for clawbacks
    const clawbacks = history.filter(h => h.hadClawback);
    if (clawbacks.length > 0) {
      score += clawbacks.length * 20;
      evidenceFactors.push(`${clawbacks.length} previous clawbacks`);
    }

    // Check performance pattern
    if (history.length > 0) {
      const avgMonthlyTriggers = history.length / 12; // Assuming 12 months of history
      if (avgMonthlyTriggers > 10) {
        score += 15;
        evidenceFactors.push('High activity pattern');
      }
    }

    return {
      score: Math.min(100, score),
      evidence: {
        totalHistory: history.length,
        fraudFlags: fraudFlags.length,
        clawbacks: clawbacks.length,
        evidenceFactors
      },
      description: `Historical behavior: ${evidenceFactors.join(', ') || 'No significant concerns'}`
    };
  }

  /**
   * Analyze for known fraud patterns
   */
  private async analyzeForFraudPatterns(
    trigger: IncentiveTrigger,
    orderDetails: OrderDetails,
    riskParams: RiskParameters
  ): Promise<Array<{
    severity: 'low' | 'medium' | 'high' | 'critical';
    description: string;
    evidence: any;
    confidence: number;
  }>> {
    const patterns = [];

    for (const fraudPattern of riskParams.fraudPatterns) {
      if (!fraudPattern.isActive) continue;

      try {
        const match = this.matchFraudPattern(fraudPattern, trigger, orderDetails);
        if (match.isMatch) {
          patterns.push({
            severity: this.mapWeightToSeverity(fraudPattern.weight),
            description: `Fraud pattern detected: ${fraudPattern.name}`,
            evidence: match.evidence,
            confidence: match.confidence
          });
        }
      } catch (error: any) {
        this.logger.warn('Error matching fraud pattern', {
          patternId: fraudPattern.id,
          error: error.message
        });
      }
    }

    return patterns;
  }

  // Helper methods

  private calculateOverallRiskScore(riskFactors: RiskFactorScore[]): number {
    const totalContribution = riskFactors.reduce((sum, factor) => sum + factor.contribution, 0);
    return Math.min(100, Math.max(0, totalContribution));
  }

  private determineRiskLevel(score: number): 'low' | 'medium' | 'high' | 'critical' {
    if (score >= 80) return 'critical';
    if (score >= 60) return 'high';
    if (score >= 30) return 'medium';
    return 'low';
  }

  private generateRecommendations(
    riskFactors: RiskFactorScore[],
    riskFlags: RiskFlag[],
    overallScore: number
  ): string[] {
    const recommendations = [];

    if (overallScore >= 80) {
      recommendations.push('Immediate manual review required - high fraud risk detected');
    } else if (overallScore >= 60) {
      recommendations.push('Manual review recommended - elevated risk factors present');
    } else if (overallScore >= 30) {
      recommendations.push('Monitor for patterns - some risk factors identified');
    } else {
      recommendations.push('Low risk - can proceed with standard approval process');
    }

    // Specific recommendations based on risk factors
    const highRiskFactors = riskFactors.filter(f => f.score > 60);
    for (const factor of highRiskFactors) {
      switch (factor.factor) {
        case 'self_referral':
          recommendations.push('Verify customer identity and relationship to employee');
          break;
        case 'frequency':
          recommendations.push('Review recent transaction patterns for anomalies');
          break;
        case 'geolocation':
          recommendations.push('Verify transaction location and employee authorization');
          break;
      }
    }

    return recommendations;
  }

  private calculateSelfReferralRiskScore(matches: SelfReferralMatch[], patterns: string[]): number {
    let score = 0;

    // Score based on matches
    for (const match of matches) {
      switch (match.type) {
        case 'bank':
          score += 40; // Bank account match is very suspicious
          break;
        case 'phone':
          score += 35; // Phone match is highly suspicious
          break;
        case 'address':
          score += match.similarity * 30; // Address similarity scaled
          break;
        case 'name':
          score += match.similarity * 20; // Name similarity (could be family)
          break;
        case 'device':
          score += 25; // Device fingerprint match
          break;
      }
    }

    // Score based on suspicious patterns
    score += patterns.length * 10;

    return Math.min(100, score);
  }

  // Mock data methods (in real implementation, these would query actual data sources)

  private async getEmployeeData(employeeId: string) {
    return {
      id: employeeId,
      name: 'John Doe',
      address: '123 Main St, City, State 12345',
      phone: '+91-9876543210',
      bankDetails: {
        accountNumber: '1234567890',
        ifsc: 'ABCD0123456'
      }
    };
  }

  private async getCustomerData(customerId: string) {
    return {
      id: customerId,
      name: 'Jane Smith',
      address: '456 Oak Ave, City, State 12346',
      phone: '+91-9876543211',
      bankDetails: {
        accountNumber: '0987654321',
        ifsc: 'EFGH0654321'
      }
    };
  }

  private async getRecentTransactions(employeeId: string, days: number) {
    // Mock recent transactions
    return [
      { orderId: 'order1', orderDate: new Date(), amount: 1000 },
      { orderId: 'order2', orderDate: new Date(Date.now() - 86400000), amount: 1500 }
    ];
  }

  private async getEmployeeUsualLocations(employeeId: string) {
    return [
      { latitude: 28.6139, longitude: 77.2090, address: 'Office Location' },
      { latitude: 28.5355, longitude: 77.3910, address: 'Home Location' }
    ];
  }

  private async getEmployeeIncentiveHistory(employeeId: string) {
    return [
      { triggerId: 'trigger1', hadFraudFlag: false, hadClawback: false },
      { triggerId: 'trigger2', hadFraudFlag: false, hadClawback: false }
    ];
  }

  // Utility methods

  private calculateAddressSimilarity(addr1: string, addr2: string): number {
    // Simple string similarity calculation
    const words1 = addr1.toLowerCase().split(/\s+/);
    const words2 = addr2.toLowerCase().split(/\s+/);
    const commonWords = words1.filter(word => words2.includes(word));
    return commonWords.length / Math.max(words1.length, words2.length);
  }

  private calculatePhoneSimilarity(phone1: string, phone2: string): number {
    const cleaned1 = phone1.replace(/\D/g, '');
    const cleaned2 = phone2.replace(/\D/g, '');
    return cleaned1 === cleaned2 ? 1 : 0;
  }

  private calculateBankDetailsSimilarity(bank1: any, bank2: any): number {
    return bank1.accountNumber === bank2.accountNumber ? 1 : 0;
  }

  private calculateNameSimilarity(name1: string, name2: string): number {
    const cleanName1 = name1.toLowerCase().replace(/[^a-z\s]/g, '');
    const cleanName2 = name2.toLowerCase().replace(/[^a-z\s]/g, '');
    
    const words1 = cleanName1.split(/\s+/);
    const words2 = cleanName2.split(/\s+/);
    
    const commonWords = words1.filter(word => words2.includes(word));
    return commonWords.length / Math.max(words1.length, words2.length);
  }

  private detectSuspiciousPatterns(trigger: any, orderDetails: any, employeeData: any, customerData: any): string[] {
    const patterns = [];
    
    // Pattern: Customer created very recently
    if (customerData.createdDate && 
        (new Date().getTime() - customerData.createdDate.getTime()) < 86400000 * 7) { // 7 days
      patterns.push('Customer account created recently');
    }
    
    // Pattern: Round number amounts
    if (orderDetails.orderValue % 1000 === 0) {
      patterns.push('Round number transaction amount');
    }
    
    return patterns;
  }

  private calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371; // Earth's radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  }

  private matchFraudPattern(pattern: any, trigger: any, orderDetails: any): {
    isMatch: boolean;
    confidence: number;
    evidence: any;
  } {
    // Simple pattern matching - in real implementation, this would be more sophisticated
    try {
      const regex = new RegExp(pattern.pattern, 'i');
      const testString = JSON.stringify({ trigger, orderDetails });
      const isMatch = regex.test(testString);
      
      return {
        isMatch,
        confidence: isMatch ? 80 : 0,
        evidence: { pattern: pattern.pattern, matched: isMatch }
      };
    } catch {
      return { isMatch: false, confidence: 0, evidence: {} };
    }
  }

  private mapWeightToSeverity(weight: number): 'low' | 'medium' | 'high' | 'critical' {
    if (weight >= 0.8) return 'critical';
    if (weight >= 0.6) return 'high';
    if (weight >= 0.3) return 'medium';
    return 'low';
  }

  // Data masking methods for privacy
  private maskSensitiveData(data: string): string {
    if (data.length <= 4) return '***';
    return data.substring(0, 2) + '***' + data.substring(data.length - 2);
  }

  private maskPhone(phone: string): string {
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.length >= 10) {
      return cleaned.substring(0, 2) + '***' + cleaned.substring(cleaned.length - 2);
    }
    return '***';
  }

  private maskName(name: string): string {
    const parts = name.split(' ');
    return parts.map(part => part.charAt(0) + '***').join(' ');
  }

  private maskLocation(geo: any): any {
    return {
      latitude: Number(geo.latitude.toFixed(2)),
      longitude: Number(geo.longitude.toFixed(2)),
      address: this.maskSensitiveData(geo.address)
    };
  }

  private generateId(): string {
    return 'risk_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }
}
