import { storage } from "./storage";
import { type Campaign, type CampaignMetrics } from "@shared/schema";
import { randomUUID } from "crypto";

// Interface for A/B test variant
export interface ABTestVariant {
  id: string;
  name: string;
  type: 'headline' | 'description' | 'image' | 'audience' | 'placement' | 'budget';
  value: any;
  impressions: number;
  clicks: number;
  conversions: number;
  cost: number;
  ctr?: number;
  cpc?: number;
  conversionRate?: number;
  costPerConversion?: number;
}

// Interface for A/B test
export interface ABTest {
  id: string;
  campaignId: string;
  name: string;
  status: 'draft' | 'running' | 'completed' | 'stopped';
  startDate?: Date;
  endDate?: Date;
  variants: ABTestVariant[];
  winningVariantId?: string;
  trafficAllocation: number; // Percentage of campaign traffic to use for test (0-100)
  confidenceLevel: number; // Required statistical confidence to declare winner (0-1)
  primaryMetric: 'ctr' | 'cpc' | 'conversionRate' | 'costPerConversion';
  createdAt: Date;
  updatedAt: Date;
}

// In-memory storage for A/B tests
const abTests = new Map<string, ABTest>();

/**
 * Creates a new A/B test for a campaign
 */
export async function createABTest(campaignId: string, testData: {
  name: string;
  variants: Omit<ABTestVariant, 'id' | 'impressions' | 'clicks' | 'conversions' | 'cost' | 'ctr' | 'cpc' | 'conversionRate' | 'costPerConversion'>[];
  trafficAllocation: number;
  confidenceLevel: number;
  primaryMetric: 'ctr' | 'cpc' | 'conversionRate' | 'costPerConversion';
}): Promise<ABTest> {
  // Verify campaign exists
  const campaign = await storage.getCampaign(campaignId);
  if (!campaign) {
    throw new Error("Campaign not found");
  }
  
  const now = new Date();
  const testId = randomUUID();
  
  // Initialize variants with metrics set to 0
  const variants = testData.variants.map(variant => ({
    ...variant,
    id: randomUUID(),
    impressions: 0,
    clicks: 0,
    conversions: 0,
    cost: 0,
  }));
  
  const abTest: ABTest = {
    id: testId,
    campaignId,
    name: testData.name,
    status: 'draft',
    variants,
    trafficAllocation: testData.trafficAllocation,
    confidenceLevel: testData.confidenceLevel,
    primaryMetric: testData.primaryMetric,
    createdAt: now,
    updatedAt: now,
  };
  
  abTests.set(testId, abTest);
  return abTest;
}

/**
 * Gets all A/B tests for a campaign
 */
export function getABTestsByCampaign(campaignId: string): ABTest[] {
  return Array.from(abTests.values()).filter(
    test => test.campaignId === campaignId
  );
}

/**
 * Gets a specific A/B test by ID
 */
export function getABTest(testId: string): ABTest | undefined {
  return abTests.get(testId);
}

/**
 * Updates an A/B test
 */
export function updateABTest(testId: string, updates: Partial<ABTest>): ABTest | undefined {
  const test = abTests.get(testId);
  if (!test) return undefined;
  
  const updatedTest = {
    ...test,
    ...updates,
    updatedAt: new Date(),
  };
  
  abTests.set(testId, updatedTest);
  return updatedTest;
}

/**
 * Starts an A/B test
 */
export function startABTest(testId: string): ABTest | undefined {
  const test = abTests.get(testId);
  if (!test || test.status !== 'draft') return undefined;
  
  const updatedTest = {
    ...test,
    status: 'running' as const,
    startDate: new Date(),
    updatedAt: new Date(),
  };
  
  abTests.set(testId, updatedTest);
  return updatedTest;
}

/**
 * Stops an A/B test
 */
export function stopABTest(testId: string): ABTest | undefined {
  const test = abTests.get(testId);
  if (!test || test.status !== 'running') return undefined;
  
  const updatedTest = {
    ...test,
    status: 'stopped' as const,
    endDate: new Date(),
    updatedAt: new Date(),
  };
  
  abTests.set(testId, updatedTest);
  return updatedTest;
}

/**
 * Records an impression for a variant in an A/B test
 */
export function recordImpression(testId: string, variantId: string): boolean {
  const test = abTests.get(testId);
  if (!test || test.status !== 'running') return false;
  
  const variantIndex = test.variants.findIndex(v => v.id === variantId);
  if (variantIndex === -1) return false;
  
  // Update the variant's impressions
  test.variants[variantIndex].impressions += 1;
  
  // Recalculate derived metrics
  updateVariantMetrics(test.variants[variantIndex]);
  
  // Update the test
  test.updatedAt = new Date();
  abTests.set(testId, test);
  
  return true;
}

/**
 * Records a click for a variant in an A/B test
 */
export function recordClick(testId: string, variantId: string): boolean {
  const test = abTests.get(testId);
  if (!test || test.status !== 'running') return false;
  
  const variantIndex = test.variants.findIndex(v => v.id === variantId);
  if (variantIndex === -1) return false;
  
  // Update the variant's clicks
  test.variants[variantIndex].clicks += 1;
  
  // Recalculate derived metrics
  updateVariantMetrics(test.variants[variantIndex]);
  
  // Update the test
  test.updatedAt = new Date();
  abTests.set(testId, test);
  
  return true;
}

/**
 * Records a conversion for a variant in an A/B test
 */
export function recordConversion(testId: string, variantId: string, conversionValue: number = 0): boolean {
  const test = abTests.get(testId);
  if (!test || test.status !== 'running') return false;
  
  const variantIndex = test.variants.findIndex(v => v.id === variantId);
  if (variantIndex === -1) return false;
  
  // Update the variant's conversions
  test.variants[variantIndex].conversions += 1;
  
  // Recalculate derived metrics
  updateVariantMetrics(test.variants[variantIndex]);
  
  // Update the test
  test.updatedAt = new Date();
  abTests.set(testId, test);
  
  return true;
}

/**
 * Records cost for a variant in an A/B test
 */
export function recordCost(testId: string, variantId: string, cost: number): boolean {
  const test = abTests.get(testId);
  if (!test || test.status !== 'running') return false;
  
  const variantIndex = test.variants.findIndex(v => v.id === variantId);
  if (variantIndex === -1) return false;
  
  // Update the variant's cost
  test.variants[variantIndex].cost += cost;
  
  // Recalculate derived metrics
  updateVariantMetrics(test.variants[variantIndex]);
  
  // Update the test
  test.updatedAt = new Date();
  abTests.set(testId, test);
  
  return true;
}

/**
 * Updates the derived metrics for a variant
 */
function updateVariantMetrics(variant: ABTestVariant): void {
  // Calculate CTR
  variant.ctr = variant.impressions > 0 ? (variant.clicks / variant.impressions) * 100 : 0;
  
  // Calculate CPC
  variant.cpc = variant.clicks > 0 ? variant.cost / variant.clicks : 0;
  
  // Calculate conversion rate
  variant.conversionRate = variant.clicks > 0 ? (variant.conversions / variant.clicks) * 100 : 0;
  
  // Calculate cost per conversion
  variant.costPerConversion = variant.conversions > 0 ? variant.cost / variant.conversions : 0;
}

/**
 * Analyzes an A/B test and determines if there's a winner
 */
export function analyzeABTest(testId: string): {
  hasWinner: boolean;
  winningVariantId?: string;
  confidenceLevel: number;
  variants: ABTestVariant[];
  primaryMetric: string;
  recommendations: string[];
} {
  const test = abTests.get(testId);
  if (!test) {
    throw new Error("A/B test not found");
  }
  
  // Check if we have enough data
  const hasEnoughData = test.variants.every(v => v.impressions >= 100);
  if (!hasEnoughData) {
    return {
      hasWinner: false,
      confidenceLevel: 0,
      variants: test.variants,
      primaryMetric: test.primaryMetric,
      recommendations: ["Not enough data collected yet. Continue the test to gather more data."]
    };
  }
  
  // Find the best performing variant based on the primary metric
  let bestVariantId: string | undefined;
  let bestMetricValue = 0;
  
  for (const variant of test.variants) {
    let metricValue = 0;
    
    switch (test.primaryMetric) {
      case 'ctr':
        metricValue = variant.ctr || 0;
        break;
      case 'conversionRate':
        metricValue = variant.conversionRate || 0;
        break;
      case 'cpc':
        // For cost metrics, lower is better
        metricValue = variant.cpc ? -variant.cpc : 0;
        break;
      case 'costPerConversion':
        // For cost metrics, lower is better
        metricValue = variant.costPerConversion ? -variant.costPerConversion : 0;
        break;
    }
    
    if (bestVariantId === undefined || metricValue > bestMetricValue) {
      bestVariantId = variant.id;
      bestMetricValue = metricValue;
    }
  }
  
  // Simple statistical significance check (in a real app, use proper statistical tests)
  // This is a simplified example - in production, use proper statistical significance testing
  const bestVariant = test.variants.find(v => v.id === bestVariantId);
  const otherVariants = test.variants.filter(v => v.id !== bestVariantId);
  
  // Calculate a simple confidence level based on sample size and performance difference
  // This is a very simplified approach - real implementation would use proper statistical methods
  let calculatedConfidence = 0;
  if (bestVariant) {
    const totalImpressions = test.variants.reduce((sum, v) => sum + v.impressions, 0);
    const sampleSizeConfidence = Math.min(totalImpressions / 1000, 0.5); // Max 0.5 confidence from sample size
    
    // Calculate average performance difference
    let performanceDiffSum = 0;
    let metricName = '';
    
    switch (test.primaryMetric) {
      case 'ctr':
        performanceDiffSum = otherVariants.reduce((sum, v) => sum + ((bestVariant.ctr || 0) - (v.ctr || 0)), 0);
        metricName = 'CTR';
        break;
      case 'conversionRate':
        performanceDiffSum = otherVariants.reduce((sum, v) => sum + ((bestVariant.conversionRate || 0) - (v.conversionRate || 0)), 0);
        metricName = 'conversion rate';
        break;
      case 'cpc':
        performanceDiffSum = otherVariants.reduce((sum, v) => sum + ((v.cpc || 0) - (bestVariant.cpc || 0)), 0);
        metricName = 'CPC';
        break;
      case 'costPerConversion':
        performanceDiffSum = otherVariants.reduce((sum, v) => sum + ((v.costPerConversion || 0) - (bestVariant.costPerConversion || 0)), 0);
        metricName = 'cost per conversion';
        break;
    }
    
    const avgPerformanceDiff = performanceDiffSum / otherVariants.length;
    const performanceDiffConfidence = Math.min(avgPerformanceDiff / 10, 0.5); // Max 0.5 confidence from performance diff
    
    calculatedConfidence = sampleSizeConfidence + performanceDiffConfidence;
    
    // Generate recommendations
    const recommendations = [];
    
    if (calculatedConfidence >= test.confidenceLevel) {
      recommendations.push(`Variant "${bestVariant.name}" is the winner with ${(calculatedConfidence * 100).toFixed(1)}% confidence.`);
      recommendations.push(`Consider implementing this variant permanently in your campaign.`);
    } else {
      recommendations.push(`No clear winner yet. Current best variant is "${bestVariant.name}" with ${(calculatedConfidence * 100).toFixed(1)}% confidence.`);
      recommendations.push(`Continue the test to reach the target confidence level of ${(test.confidenceLevel * 100).toFixed(1)}%.`);
    }
    
    if (bestVariant.type === 'headline' || bestVariant.type === 'description') {
      recommendations.push(`The winning ${bestVariant.type} shows that your audience responds well to: "${bestVariant.value}".`);
    }
    
    return {
      hasWinner: calculatedConfidence >= test.confidenceLevel,
      winningVariantId: calculatedConfidence >= test.confidenceLevel ? bestVariantId : undefined,
      confidenceLevel: calculatedConfidence,
      variants: test.variants,
      primaryMetric: metricName,
      recommendations
    };
  }
  
  return {
    hasWinner: false,
    confidenceLevel: 0,
    variants: test.variants,
    primaryMetric: test.primaryMetric,
    recommendations: ["Unable to determine a winner. Check test configuration."]
  };
}

/**
 * Completes an A/B test and applies the winning variant
 */
export async function completeABTest(testId: string, applyWinner: boolean = true): Promise<ABTest | undefined> {
  const test = abTests.get(testId);
  if (!test || test.status !== 'running') return undefined;
  
  // Analyze the test to find the winner
  const analysis = analyzeABTest(testId);
  
  if (!analysis.hasWinner) {
    throw new Error("Cannot complete test without a winner");
  }
  
  // Update the test with the winning variant and mark as completed
  const updatedTest = {
    ...test,
    status: 'completed' as const,
    endDate: new Date(),
    winningVariantId: analysis.winningVariantId,
    updatedAt: new Date(),
  };
  
  abTests.set(testId, updatedTest);
  
  // Apply the winning variant to the campaign if requested
  if (applyWinner && analysis.winningVariantId) {
    const winningVariant = test.variants.find(v => v.id === analysis.winningVariantId);
    if (winningVariant) {
      const campaign = await storage.getCampaign(test.campaignId);
      if (campaign) {
        const updates: Partial<Campaign> = {};
        
        // Apply the winning variant based on its type
        switch (winningVariant.type) {
          case 'headline':
            if (!updates.adCreative) {
              updates.adCreative = { ...campaign.adCreative };
            }
            updates.adCreative.headline = winningVariant.value;
            break;
          case 'description':
            if (!updates.adCreative) {
              updates.adCreative = { ...campaign.adCreative };
            }
            updates.adCreative.description = winningVariant.value;
            break;
          case 'budget':
            updates.dailyBudget = winningVariant.value.toString();
            break;
          // Handle other variant types as needed
        }
        
        await storage.updateCampaign(campaign.id, updates);
      }
    }
  }
  
  return updatedTest;
}

/**
 * Deletes an A/B test
 */
export function deleteABTest(testId: string): boolean {
  return abTests.delete(testId);
}