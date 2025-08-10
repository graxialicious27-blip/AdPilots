import { storage } from "./storage";
import { type Campaign, type CampaignMetrics } from "@shared/schema";

/**
 * Interface for budget allocation recommendation
 */
export interface BudgetAllocationRecommendation {
  campaignId: string;
  currentDailyBudget: number;
  recommendedDailyBudget: number;
  changePercentage: number;
  reasoning: string;
  expectedImprovements: {
    impressions: number;
    clicks: number;
    conversions: number;
    roi: number;
  };
  createdAt: Date;
}

/**
 * Interface for budget distribution across platforms
 */
export interface PlatformBudgetDistribution {
  platform: string;
  currentAllocation: number; // Percentage
  recommendedAllocation: number; // Percentage
  reasoning: string;
}

/**
 * Interface for budget optimization parameters
 */
export interface BudgetOptimizationParameters {
  minDailyBudget?: number;
  maxDailyBudget?: number;
  maxBudgetChangePercentage?: number;
  optimizationGoal?: "conversions" | "clicks" | "impressions" | "roi";
  enableAutomaticAdjustments?: boolean;
}

// In-memory storage for budget recommendations
const budgetRecommendations = new Map<string, BudgetAllocationRecommendation[]>();

/**
 * Analyzes campaign performance and generates budget allocation recommendations
 */
export async function analyzeBudgetAllocation(
  campaignId: string,
  params?: BudgetOptimizationParameters
): Promise<BudgetAllocationRecommendation> {
  // Get campaign and its metrics
  const campaign = await storage.getCampaign(campaignId);
  if (!campaign) {
    throw new Error("Campaign not found");
  }

  const metrics = await storage.getCampaignMetrics(campaignId);
  
  // Default parameters
  const defaultParams: Required<BudgetOptimizationParameters> = {
    minDailyBudget: 5,
    maxDailyBudget: 1000,
    maxBudgetChangePercentage: 20,
    optimizationGoal: "conversions",
    enableAutomaticAdjustments: false,
  };
  
  // Merge with provided parameters
  const optimizationParams = { ...defaultParams, ...params };
  
  // Current daily budget
  const currentDailyBudget = campaign.dailyBudget;
  
  // Calculate performance metrics
  const ctr = metrics.clicks / metrics.impressions * 100 || 0;
  const conversionRate = metrics.conversions / metrics.clicks * 100 || 0;
  const cpc = metrics.spent / metrics.clicks || 0;
  const cpa = metrics.spent / metrics.conversions || 0;
  
  // Calculate ROI (assuming average conversion value of $50 for demo purposes)
  const conversionValue = 50;
  const revenue = metrics.conversions * conversionValue;
  const roi = (revenue - metrics.spent) / metrics.spent * 100 || 0;
  
  // Determine budget adjustment based on performance
  let budgetAdjustmentPercentage = 0;
  let reasoning = "";
  
  switch (optimizationParams.optimizationGoal) {
    case "conversions":
      // If CPA is good (below $30 for demo), increase budget
      if (cpa < 30 && conversionRate > 2) {
        budgetAdjustmentPercentage = Math.min(15, optimizationParams.maxBudgetChangePercentage);
        reasoning = `CPA of $${cpa.toFixed(2)} is below target and conversion rate of ${conversionRate.toFixed(1)}% is above average. Recommending budget increase to scale results.`;
      } 
      // If CPA is too high, decrease budget
      else if (cpa > 50) {
        budgetAdjustmentPercentage = -Math.min(10, optimizationParams.maxBudgetChangePercentage);
        reasoning = `CPA of $${cpa.toFixed(2)} is above target. Recommending budget decrease to improve efficiency.`;
      }
      // If performance is average, maintain budget
      else {
        budgetAdjustmentPercentage = 0;
        reasoning = `CPA of $${cpa.toFixed(2)} is within acceptable range. Recommending maintaining current budget.`;
      }
      break;
      
    case "clicks":
      // If CPC is good (below $2 for demo), increase budget
      if (cpc < 2 && ctr > 1.5) {
        budgetAdjustmentPercentage = Math.min(15, optimizationParams.maxBudgetChangePercentage);
        reasoning = `CPC of $${cpc.toFixed(2)} is below target and CTR of ${ctr.toFixed(1)}% is above average. Recommending budget increase to scale results.`;
      } 
      // If CPC is too high, decrease budget
      else if (cpc > 4) {
        budgetAdjustmentPercentage = -Math.min(10, optimizationParams.maxBudgetChangePercentage);
        reasoning = `CPC of $${cpc.toFixed(2)} is above target. Recommending budget decrease to improve efficiency.`;
      }
      // If performance is average, maintain budget
      else {
        budgetAdjustmentPercentage = 0;
        reasoning = `CPC of $${cpc.toFixed(2)} is within acceptable range. Recommending maintaining current budget.`;
      }
      break;
      
    case "impressions":
      // If campaign is getting good impression volume, increase budget
      if (metrics.impressions > 10000 && campaign.dailyBudget < 100) {
        budgetAdjustmentPercentage = Math.min(20, optimizationParams.maxBudgetChangePercentage);
        reasoning = `Campaign is generating good impression volume (${metrics.impressions.toLocaleString()}) at current budget level. Recommending budget increase to scale reach.`;
      } 
      // If impression volume is low, consider decreasing budget
      else if (metrics.impressions < 1000 && campaign.dailyBudget > 50) {
        budgetAdjustmentPercentage = -Math.min(15, optimizationParams.maxBudgetChangePercentage);
        reasoning = `Campaign is generating low impression volume (${metrics.impressions.toLocaleString()}) for current budget. Recommending budget decrease to improve efficiency.`;
      }
      // If performance is average, maintain budget
      else {
        budgetAdjustmentPercentage = 0;
        reasoning = `Impression volume (${metrics.impressions.toLocaleString()}) is proportional to current budget. Recommending maintaining current budget.`;
      }
      break;
      
    case "roi":
      // If ROI is good (above 200% for demo), increase budget
      if (roi > 200) {
        budgetAdjustmentPercentage = Math.min(20, optimizationParams.maxBudgetChangePercentage);
        reasoning = `ROI of ${roi.toFixed(1)}% is excellent. Recommending budget increase to scale profitable results.`;
      } 
      // If ROI is negative or very low, decrease budget
      else if (roi < 50) {
        budgetAdjustmentPercentage = -Math.min(20, optimizationParams.maxBudgetChangePercentage);
        reasoning = `ROI of ${roi.toFixed(1)}% is below target. Recommending budget decrease to improve profitability.`;
      }
      // If ROI is moderate, maintain budget
      else {
        budgetAdjustmentPercentage = 0;
        reasoning = `ROI of ${roi.toFixed(1)}% is within acceptable range. Recommending maintaining current budget.`;
      }
      break;
  }
  
  // Calculate recommended budget
  let recommendedDailyBudget = currentDailyBudget * (1 + budgetAdjustmentPercentage / 100);
  
  // Apply min/max constraints
  recommendedDailyBudget = Math.max(
    optimizationParams.minDailyBudget,
    Math.min(optimizationParams.maxDailyBudget, recommendedDailyBudget)
  );
  
  // Round to 2 decimal places
  recommendedDailyBudget = Math.round(recommendedDailyBudget * 100) / 100;
  
  // Calculate expected improvements
  const expectedImprovements = calculateExpectedImprovements(
    metrics,
    currentDailyBudget,
    recommendedDailyBudget,
    ctr,
    conversionRate,
    conversionValue
  );
  
  // Create recommendation
  const recommendation: BudgetAllocationRecommendation = {
    campaignId,
    currentDailyBudget,
    recommendedDailyBudget,
    changePercentage: ((recommendedDailyBudget - currentDailyBudget) / currentDailyBudget) * 100,
    reasoning,
    expectedImprovements,
    createdAt: new Date(),
  };
  
  // Store recommendation
  const campaignRecommendations = budgetRecommendations.get(campaignId) || [];
  campaignRecommendations.unshift(recommendation);
  budgetRecommendations.set(campaignId, campaignRecommendations.slice(0, 10)); // Keep last 10 recommendations
  
  return recommendation;
}

/**
 * Calculates expected improvements based on budget changes
 */
function calculateExpectedImprovements(
  metrics: CampaignMetrics,
  currentBudget: number,
  recommendedBudget: number,
  ctr: number,
  conversionRate: number,
  conversionValue: number
): {
  impressions: number;
  clicks: number;
  conversions: number;
  roi: number;
} {
  // Budget ratio
  const budgetRatio = recommendedBudget / currentBudget;
  
  // If budget is unchanged, no improvements
  if (budgetRatio === 1) {
    return {
      impressions: 0,
      clicks: 0,
      conversions: 0,
      roi: 0,
    };
  }
  
  // Calculate expected changes
  // Note: In a real system, this would use more sophisticated models
  // that account for diminishing returns, etc.
  
  // For demo purposes, we'll use a simple linear model with some adjustments
  const impressionChange = metrics.impressions * (budgetRatio - 1);
  
  // CTR might improve slightly if we're reducing budget (focusing on better inventory)
  // or decrease slightly if we're increasing budget (expanding to less targeted inventory)
  const ctrAdjustment = budgetRatio > 1 ? 0.95 : 1.05; // 5% adjustment
  const expectedCtr = ctr * ctrAdjustment;
  
  // Calculate expected clicks based on new impressions and adjusted CTR
  const expectedImpressions = metrics.impressions + impressionChange;
  const expectedClicks = (expectedImpressions * expectedCtr) / 100 - metrics.clicks;
  
  // Conversion rate might follow a similar pattern
  const convRateAdjustment = budgetRatio > 1 ? 0.97 : 1.03; // 3% adjustment
  const expectedConvRate = conversionRate * convRateAdjustment;
  
  // Calculate expected conversions
  const totalExpectedClicks = metrics.clicks + expectedClicks;
  const expectedConversions = (totalExpectedClicks * expectedConvRate) / 100 - metrics.conversions;
  
  // Calculate expected ROI change
  const currentRevenue = metrics.conversions * conversionValue;
  const currentRoi = (currentRevenue - metrics.spent) / metrics.spent * 100;
  
  const expectedRevenue = (metrics.conversions + expectedConversions) * conversionValue;
  const expectedCost = recommendedBudget / currentBudget * metrics.spent;
  const expectedRoi = (expectedRevenue - expectedCost) / expectedCost * 100;
  
  const roiChange = expectedRoi - currentRoi;
  
  return {
    impressions: Math.round(impressionChange),
    clicks: Math.round(expectedClicks),
    conversions: Math.round(expectedConversions * 10) / 10, // Round to 1 decimal
    roi: Math.round(roiChange * 10) / 10, // Round to 1 decimal
  };
}

/**
 * Gets budget recommendations history for a campaign
 */
export function getBudgetRecommendationsHistory(campaignId: string): BudgetAllocationRecommendation[] {
  return budgetRecommendations.get(campaignId) || [];
}

/**
 * Applies budget recommendation to a campaign
 */
export async function applyBudgetRecommendation(
  campaignId: string,
  dailyBudget: number
): Promise<Campaign> {
  // Get campaign
  const campaign = await storage.getCampaign(campaignId);
  if (!campaign) {
    throw new Error("Campaign not found");
  }
  
  // Update campaign with new budget
  const updatedCampaign = await storage.updateCampaign(campaignId, {
    dailyBudget,
  });
  
  if (!updatedCampaign) {
    throw new Error("Failed to update campaign budget");
  }
  
  return updatedCampaign;
}

/**
 * Analyzes budget distribution across platforms for multi-platform campaigns
 */
export async function analyzePlatformBudgetDistribution(
  campaignId: string
): Promise<PlatformBudgetDistribution[]> {
  // Get campaign
  const campaign = await storage.getCampaign(campaignId);
  if (!campaign) {
    throw new Error("Campaign not found");
  }
  
  // If campaign only has one platform, return empty array
  if (campaign.platforms.length <= 1) {
    return [];
  }
  
  // Get metrics
  const metrics = await storage.getCampaignMetrics(campaignId);
  
  // In a real implementation, we would have platform-specific metrics
  // For this demo, we'll generate mock platform metrics
  
  const platformMetrics: Record<string, {
    impressions: number;
    clicks: number;
    conversions: number;
    spent: number;
    ctr: number;
    conversionRate: number;
    cpa: number;
  }> = {};
  
  // Generate mock metrics for each platform
  let totalSpent = 0;
  
  for (const platform of campaign.platforms) {
    // Generate random performance metrics for demo
    // In reality, these would come from the ad platforms' APIs
    const platformSpent = metrics.spent * (0.3 + Math.random() * 0.4); // 30-70% of total
    totalSpent += platformSpent;
    
    const impressions = metrics.impressions * (0.3 + Math.random() * 0.4);
    const ctr = (1 + Math.random() * 3); // 1-4%
    const clicks = impressions * (ctr / 100);
    const conversionRate = (1 + Math.random() * 4); // 1-5%
    const conversions = clicks * (conversionRate / 100);
    const cpa = platformSpent / conversions;
    
    platformMetrics[platform] = {
      impressions,
      clicks,
      conversions,
      spent: platformSpent,
      ctr,
      conversionRate,
      cpa,
    };
  }
  
  // Normalize spent values to match total
  const spentRatio = metrics.spent / totalSpent;
  for (const platform in platformMetrics) {
    platformMetrics[platform].spent *= spentRatio;
  }
  
  // Calculate current allocations
  const currentAllocations: Record<string, number> = {};
  for (const platform in platformMetrics) {
    currentAllocations[platform] = (platformMetrics[platform].spent / metrics.spent) * 100;
  }
  
  // Calculate performance scores for each platform
  // Higher score = better performance = more budget
  const performanceScores: Record<string, number> = {};
  
  for (const platform in platformMetrics) {
    const pm = platformMetrics[platform];
    
    // Calculate a performance score based on CPA, CTR, and conversion rate
    // Lower CPA is better, higher CTR and conversion rate are better
    const cpaScore = 100 / (pm.cpa + 1); // Inverse relationship
    const ctrScore = pm.ctr * 10; // Direct relationship
    const convRateScore = pm.conversionRate * 15; // Direct relationship
    
    // Weighted score (can be adjusted based on campaign objective)
    performanceScores[platform] = cpaScore * 0.5 + ctrScore * 0.3 + convRateScore * 0.2;
  }
  
  // Calculate recommended allocations based on performance scores
  const totalScore = Object.values(performanceScores).reduce((sum, score) => sum + score, 0);
  const recommendedAllocations: Record<string, number> = {};
  
  for (const platform in performanceScores) {
    recommendedAllocations[platform] = (performanceScores[platform] / totalScore) * 100;
  }
  
  // Generate reasoning for each platform
  const distributions: PlatformBudgetDistribution[] = [];
  
  for (const platform in currentAllocations) {
    const pm = platformMetrics[platform];
    const currentAllocation = currentAllocations[platform];
    const recommendedAllocation = recommendedAllocations[platform];
    const change = recommendedAllocation - currentAllocation;
    
    let reasoning = "";
    if (change > 5) {
      reasoning = `${platform} is performing well with a CTR of ${pm.ctr.toFixed(1)}% and conversion rate of ${pm.conversionRate.toFixed(1)}%. Recommend increasing budget allocation.`;
    } else if (change < -5) {
      reasoning = `${platform} has a higher CPA ($${pm.cpa.toFixed(2)}) compared to other platforms. Recommend decreasing budget allocation.`;
    } else {
      reasoning = `${platform} is performing as expected. Recommend maintaining similar budget allocation.`;
    }
    
    distributions.push({
      platform,
      currentAllocation: Math.round(currentAllocation * 10) / 10, // Round to 1 decimal
      recommendedAllocation: Math.round(recommendedAllocation * 10) / 10, // Round to 1 decimal
      reasoning,
    });
  }
  
  return distributions;
}