import { storage } from "./storage";
import { type Campaign, type CampaignMetrics } from "@shared/schema";

/**
 * Interface for bid strategy
 */
export interface BidStrategy {
  id: string;
  name: string;
  description: string;
  type: "manual" | "target_cpa" | "target_roas" | "maximize_conversions" | "maximize_clicks";
  parameters: {
    targetCpa?: number; // For target_cpa strategy
    targetRoas?: number; // For target_roas strategy
    maxBid?: number; // Maximum bid cap
    minBid?: number; // Minimum bid floor
    bidAdjustments?: {
      device?: Record<string, number>; // e.g., {"mobile": 1.2, "desktop": 1.0, "tablet": 0.9}
      dayOfWeek?: Record<string, number>; // e.g., {"monday": 1.1, "sunday": 0.8}
      hourOfDay?: Record<string, number>; // e.g., {"9": 1.2, "22": 0.7}
      location?: Record<string, number>; // e.g., {"New York": 1.3, "Rural": 0.8}
      audience?: Record<string, number>; // e.g., {"in-market": 1.2, "affinity": 0.9}
    };
  };
  status: "active" | "paused";
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Interface for bid recommendation
 */
export interface BidRecommendation {
  campaignId: string;
  currentBid: number;
  recommendedBid: number;
  changePercentage: number;
  reasoning: string;
  expectedImprovements: {
    ctr?: number;
    conversionRate?: number;
    cpa?: number;
    roas?: number;
  };
  createdAt: Date;
}

/**
 * Interface for bid optimization parameters
 */
export interface BidOptimizationParameters {
  targetCpa?: number;
  targetRoas?: number;
  maxBidChangePercentage?: number;
  optimizationGoal?: "conversions" | "clicks" | "impressions" | "roi";
  enableAutomaticAdjustments?: boolean;
}

// In-memory storage for bid strategies and recommendations
const bidStrategies = new Map<string, BidStrategy>();
const bidRecommendations = new Map<string, BidRecommendation[]>();

/**
 * Creates a new bid strategy
 */
export function createBidStrategy(strategy: Omit<BidStrategy, 'id' | 'createdAt' | 'updatedAt'>): BidStrategy {
  const now = new Date();
  const id = `strategy-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  
  const newStrategy: BidStrategy = {
    ...strategy,
    id,
    createdAt: now,
    updatedAt: now,
  };
  
  bidStrategies.set(id, newStrategy);
  return newStrategy;
}

/**
 * Gets all bid strategies
 */
export function getAllBidStrategies(): BidStrategy[] {
  return Array.from(bidStrategies.values());
}

/**
 * Gets a specific bid strategy by ID
 */
export function getBidStrategy(id: string): BidStrategy | undefined {
  return bidStrategies.get(id);
}

/**
 * Updates a bid strategy
 */
export function updateBidStrategy(id: string, updates: Partial<BidStrategy>): BidStrategy | undefined {
  const strategy = bidStrategies.get(id);
  if (!strategy) return undefined;
  
  const updatedStrategy = {
    ...strategy,
    ...updates,
    updatedAt: new Date(),
  };
  
  bidStrategies.set(id, updatedStrategy);
  return updatedStrategy;
}

/**
 * Deletes a bid strategy
 */
export function deleteBidStrategy(id: string): boolean {
  return bidStrategies.delete(id);
}

/**
 * Analyzes campaign performance and generates bid recommendations
 */
export async function analyzeBidding(
  campaignId: string,
  params?: BidOptimizationParameters
): Promise<BidRecommendation> {
  // Get campaign and its metrics
  const campaign = await storage.getCampaign(campaignId);
  if (!campaign) {
    throw new Error("Campaign not found");
  }

  const metrics = await storage.getCampaignMetrics(campaignId);
  
  // Default parameters
  const defaultParams: Required<BidOptimizationParameters> = {
    targetCpa: 30, // $30 per conversion
    targetRoas: 200, // 200% return on ad spend
    maxBidChangePercentage: 20,
    optimizationGoal: "conversions",
    enableAutomaticAdjustments: false,
  };
  
  // Merge with provided parameters
  const optimizationParams = { ...defaultParams, ...params };
  
  // Current bid (for demo purposes, we'll use a default value)
  // In a real system, this would come from the campaign settings or ad platform API
  const currentBid = campaign.bid || 1.0; // Default $1.00 CPC bid
  
  // Calculate performance metrics
  const ctr = metrics.clicks / metrics.impressions * 100 || 0;
  const conversionRate = metrics.conversions / metrics.clicks * 100 || 0;
  const cpc = metrics.spent / metrics.clicks || 0;
  const cpa = metrics.spent / metrics.conversions || 0;
  
  // Calculate ROAS (assuming average conversion value of $50 for demo purposes)
  const conversionValue = 50;
  const revenue = metrics.conversions * conversionValue;
  const roas = (revenue / metrics.spent) * 100 || 0;
  
  // Determine bid adjustment based on performance and optimization goal
  let bidAdjustmentPercentage = 0;
  let reasoning = "";
  
  switch (optimizationParams.optimizationGoal) {
    case "conversions":
      // Target CPA bidding strategy
      if (cpa > 0) {
        // If current CPA is higher than target, decrease bid
        if (cpa > optimizationParams.targetCpa) {
          bidAdjustmentPercentage = -Math.min(
            ((cpa - optimizationParams.targetCpa) / cpa) * 100,
            optimizationParams.maxBidChangePercentage
          );
          reasoning = `Current CPA of $${cpa.toFixed(2)} is higher than target CPA of $${optimizationParams.targetCpa.toFixed(2)}. Recommending bid decrease to improve efficiency.`;
        }
        // If current CPA is lower than target and conversion volume is good, increase bid
        else if (cpa < optimizationParams.targetCpa * 0.8 && metrics.conversions > 5) {
          bidAdjustmentPercentage = Math.min(
            ((optimizationParams.targetCpa - cpa) / cpa) * 50, // More conservative increase (50% of the "gap")
            optimizationParams.maxBidChangePercentage
          );
          reasoning = `Current CPA of $${cpa.toFixed(2)} is well below target CPA of $${optimizationParams.targetCpa.toFixed(2)}. Recommending bid increase to capture more conversions while maintaining efficiency.`;
        }
        // If CPA is close to target, maintain bid
        else {
          bidAdjustmentPercentage = 0;
          reasoning = `Current CPA of $${cpa.toFixed(2)} is close to target CPA of $${optimizationParams.targetCpa.toFixed(2)}. Recommending maintaining current bid.`;
        }
      } else {
        // No conversions yet, adjust based on clicks
        if (metrics.clicks > 100) {
          // Many clicks but no conversions - decrease bid
          bidAdjustmentPercentage = -Math.min(15, optimizationParams.maxBidChangePercentage);
          reasoning = `Campaign has ${metrics.clicks} clicks but no conversions. Recommending bid decrease to improve efficiency.`;
        } else if (metrics.clicks < 10 && metrics.impressions > 1000) {
          // Low CTR - decrease bid slightly
          bidAdjustmentPercentage = -Math.min(10, optimizationParams.maxBidChangePercentage);
          reasoning = `Campaign has low CTR (${ctr.toFixed(2)}%) with sufficient impressions. Recommending bid decrease to improve ad relevance before scaling.`;
        } else if (metrics.impressions < 100) {
          // Not enough data - increase bid to gather data
          bidAdjustmentPercentage = Math.min(10, optimizationParams.maxBidChangePercentage);
          reasoning = `Campaign has insufficient data (${metrics.impressions} impressions). Recommending bid increase to gather more performance data.`;
        } else {
          // Maintain bid and continue monitoring
          bidAdjustmentPercentage = 0;
          reasoning = `Campaign has ${metrics.clicks} clicks but no conversions yet. Recommending maintaining current bid while gathering more data.`;
        }
      }
      break;
      
    case "clicks":
      // Maximize clicks bidding strategy
      if (cpc > 0) {
        // If CPC is too high, decrease bid
        if (cpc > 2.0) { // Assuming $2.00 is our max acceptable CPC for this demo
          bidAdjustmentPercentage = -Math.min(
            ((cpc - 2.0) / cpc) * 100,
            optimizationParams.maxBidChangePercentage
          );
          reasoning = `Current CPC of $${cpc.toFixed(2)} is higher than target. Recommending bid decrease to improve click efficiency.`;
        }
        // If CPC is very low and CTR is also low, increase bid
        else if (cpc < 0.5 && ctr < 1.0) {
          bidAdjustmentPercentage = Math.min(15, optimizationParams.maxBidChangePercentage);
          reasoning = `Current CPC of $${cpc.toFixed(2)} is low but CTR is also low (${ctr.toFixed(2)}%). Recommending bid increase to improve ad position and CTR.`;
        }
        // If CPC is good and CTR is low, maintain bid (focus on ad quality)
        else if (ctr < 1.0) {
          bidAdjustmentPercentage = 0;
          reasoning = `Current CPC of $${cpc.toFixed(2)} is good but CTR is low (${ctr.toFixed(2)}%). Recommending maintaining current bid while improving ad relevance.`;
        }
        // If CPC is good and CTR is good, maintain bid
        else {
          bidAdjustmentPercentage = 0;
          reasoning = `Current CPC of $${cpc.toFixed(2)} and CTR of ${ctr.toFixed(2)}% are within target ranges. Recommending maintaining current bid.`;
        }
      } else {
        // No clicks yet, adjust based on impressions
        if (metrics.impressions > 1000) {
          // Many impressions but no clicks - increase bid
          bidAdjustmentPercentage = Math.min(15, optimizationParams.maxBidChangePercentage);
          reasoning = `Campaign has ${metrics.impressions} impressions but no clicks. Recommending bid increase to improve ad position and visibility.`;
        } else {
          // Not enough data - maintain bid
          bidAdjustmentPercentage = 0;
          reasoning = `Campaign has insufficient data (${metrics.impressions} impressions). Recommending maintaining current bid while gathering more data.`;
        }
      }
      break;
      
    case "roi":
      // Target ROAS bidding strategy
      if (roas > 0) {
        // If current ROAS is lower than target, decrease bid
        if (roas < optimizationParams.targetRoas) {
          bidAdjustmentPercentage = -Math.min(
            ((optimizationParams.targetRoas - roas) / optimizationParams.targetRoas) * 50,
            optimizationParams.maxBidChangePercentage
          );
          reasoning = `Current ROAS of ${roas.toFixed(1)}% is lower than target ROAS of ${optimizationParams.targetRoas.toFixed(1)}%. Recommending bid decrease to improve return on ad spend.`;
        }
        // If current ROAS is higher than target and conversion volume is good, increase bid
        else if (roas > optimizationParams.targetRoas * 1.2 && metrics.conversions > 5) {
          bidAdjustmentPercentage = Math.min(
            ((roas - optimizationParams.targetRoas) / optimizationParams.targetRoas) * 30,
            optimizationParams.maxBidChangePercentage
          );
          reasoning = `Current ROAS of ${roas.toFixed(1)}% is well above target ROAS of ${optimizationParams.targetRoas.toFixed(1)}%. Recommending bid increase to capture more conversions while maintaining profitability.`;
        }
        // If ROAS is close to target, maintain bid
        else {
          bidAdjustmentPercentage = 0;
          reasoning = `Current ROAS of ${roas.toFixed(1)}% is close to target ROAS of ${optimizationParams.targetRoas.toFixed(1)}%. Recommending maintaining current bid.`;
        }
      } else {
        // No conversions yet, adjust based on clicks and impressions
        if (metrics.clicks > 50) {
          // Many clicks but no conversions - decrease bid
          bidAdjustmentPercentage = -Math.min(15, optimizationParams.maxBidChangePercentage);
          reasoning = `Campaign has ${metrics.clicks} clicks but no conversions. Recommending bid decrease to improve efficiency before scaling.`;
        } else if (metrics.impressions < 1000) {
          // Not enough data - maintain bid
          bidAdjustmentPercentage = 0;
          reasoning = `Campaign has insufficient data (${metrics.impressions} impressions). Recommending maintaining current bid while gathering more data.`;
        } else {
          // Some impressions, few clicks - slight decrease
          bidAdjustmentPercentage = -Math.min(10, optimizationParams.maxBidChangePercentage);
          reasoning = `Campaign has ${metrics.impressions} impressions and ${metrics.clicks} clicks but no conversions. Recommending slight bid decrease while gathering more data.`;
        }
      }
      break;
      
    case "impressions":
      // Maximize impressions bidding strategy
      if (metrics.impressions < 1000) {
        // Low impressions - increase bid
        bidAdjustmentPercentage = Math.min(15, optimizationParams.maxBidChangePercentage);
        reasoning = `Campaign has low impression volume (${metrics.impressions}). Recommending bid increase to improve ad visibility and reach.`;
      } else if (ctr < 0.5 && metrics.impressions > 5000) {
        // Many impressions but very low CTR - decrease bid
        bidAdjustmentPercentage = -Math.min(10, optimizationParams.maxBidChangePercentage);
        reasoning = `Campaign has good impression volume (${metrics.impressions}) but very low CTR (${ctr.toFixed(2)}%). Recommending bid decrease to focus on more relevant placements.`;
      } else {
        // Reasonable performance - maintain bid
        bidAdjustmentPercentage = 0;
        reasoning = `Campaign has good impression volume (${metrics.impressions}) with acceptable CTR (${ctr.toFixed(2)}%). Recommending maintaining current bid.`;
      }
      break;
  }
  
  // Calculate recommended bid
  let recommendedBid = currentBid * (1 + bidAdjustmentPercentage / 100);
  
  // Round to 2 decimal places
  recommendedBid = Math.round(recommendedBid * 100) / 100;
  
  // Calculate expected improvements
  const expectedImprovements = calculateExpectedBidImprovements(
    metrics,
    currentBid,
    recommendedBid,
    ctr,
    conversionRate,
    cpa,
    roas
  );
  
  // Create recommendation
  const recommendation: BidRecommendation = {
    campaignId,
    currentBid,
    recommendedBid,
    changePercentage: ((recommendedBid - currentBid) / currentBid) * 100,
    reasoning,
    expectedImprovements,
    createdAt: new Date(),
  };
  
  // Store recommendation
  const campaignRecommendations = bidRecommendations.get(campaignId) || [];
  campaignRecommendations.unshift(recommendation);
  bidRecommendations.set(campaignId, campaignRecommendations.slice(0, 10)); // Keep last 10 recommendations
  
  return recommendation;
}

/**
 * Calculates expected improvements based on bid changes
 */
function calculateExpectedBidImprovements(
  metrics: CampaignMetrics,
  currentBid: number,
  recommendedBid: number,
  ctr: number,
  conversionRate: number,
  cpa: number,
  roas: number
): {
  ctr?: number;
  conversionRate?: number;
  cpa?: number;
  roas?: number;
} {
  // Bid ratio
  const bidRatio = recommendedBid / currentBid;
  
  // If bid is unchanged, no improvements
  if (bidRatio === 1) {
    return {};
  }
  
  const improvements: {
    ctr?: number;
    conversionRate?: number;
    cpa?: number;
    roas?: number;
  } = {};
  
  // Calculate expected changes
  // Note: In a real system, this would use more sophisticated models
  // that account for auction dynamics, quality score, etc.
  
  // For demo purposes, we'll use simplified models
  
  // CTR improvements
  // Higher bids generally lead to better positions and higher CTR
  // Lower bids may reduce CTR
  if (bidRatio > 1) {
    // Increasing bid - CTR improvement with diminishing returns
    // The formula models diminishing returns as bid increases
    const ctrImprovement = Math.min(30, (Math.log(bidRatio) / Math.log(2)) * 15);
    improvements.ctr = ctrImprovement;
  } else {
    // Decreasing bid - CTR reduction, but not proportional
    // The formula models a less severe CTR drop when reducing bids
    const ctrReduction = Math.max(-20, (Math.log(bidRatio) / Math.log(0.5)) * 10);
    improvements.ctr = ctrReduction;
  }
  
  // CPA improvements
  // For CPA, we want to see a decrease (improvement) when we lower bids
  // and potentially an increase when we raise bids
  if (bidRatio < 1 && cpa > 0) {
    // Decreasing bid - CPA improvement if we were overbidding
    const cpaImprovement = Math.min(25, (1 - bidRatio) * 100 * 0.8);
    improvements.cpa = -cpaImprovement; // Negative means CPA decreases (improves)
  } else if (bidRatio > 1 && cpa > 0) {
    // Increasing bid - CPA may worsen
    const cpaReduction = Math.max(-30, (1 - bidRatio) * 100 * 0.8);
    improvements.cpa = -cpaReduction; // Positive means CPA increases (worsens)
  }
  
  // ROAS improvements
  // ROAS is inversely related to CPA changes
  if (improvements.cpa && roas > 0) {
    // If CPA improves (decreases), ROAS improves (increases)
    improvements.roas = -improvements.cpa * 0.9; // Approximate inverse relationship
  }
  
  // Conversion rate improvements
  // Higher bids may lead to better quality traffic in some cases
  if (bidRatio > 1 && conversionRate > 0) {
    // Increasing bid - potential conversion rate improvement from better placement
    const convRateImprovement = Math.min(15, (Math.log(bidRatio) / Math.log(2)) * 8);
    improvements.conversionRate = convRateImprovement;
  }
  
  return improvements;
}

/**
 * Gets bid recommendations history for a campaign
 */
export function getBidRecommendationsHistory(campaignId: string): BidRecommendation[] {
  return bidRecommendations.get(campaignId) || [];
}

/**
 * Applies bid recommendation to a campaign
 */
export async function applyBidRecommendation(
  campaignId: string,
  bid: number
): Promise<Campaign> {
  // Get campaign
  const campaign = await storage.getCampaign(campaignId);
  if (!campaign) {
    throw new Error("Campaign not found");
  }
  
  // Update campaign with new bid
  const updatedCampaign = await storage.updateCampaign(campaignId, {
    bid,
  });
  
  if (!updatedCampaign) {
    throw new Error("Failed to update campaign bid");
  }
  
  return updatedCampaign;
}

/**
 * Creates bid adjustments for different targeting dimensions
 */
export function createBidAdjustments(
  strategyId: string,
  adjustments: BidStrategy["parameters"]["bidAdjustments"]
): BidStrategy | undefined {
  const strategy = bidStrategies.get(strategyId);
  if (!strategy) return undefined;
  
  const updatedStrategy = {
    ...strategy,
    parameters: {
      ...strategy.parameters,
      bidAdjustments: {
        ...strategy.parameters.bidAdjustments,
        ...adjustments,
      },
    },
    updatedAt: new Date(),
  };
  
  bidStrategies.set(strategyId, updatedStrategy);
  return updatedStrategy;
}

/**
 * Initializes default bid strategies
 */
export function initializeDefaultBidStrategies(): void {
  // Only initialize if no strategies exist
  if (bidStrategies.size === 0) {
    // Target CPA strategy
    createBidStrategy({
      name: "Balanced CPA",
      description: "Automatically adjusts bids to achieve target cost per acquisition",
      type: "target_cpa",
      parameters: {
        targetCpa: 30,
        maxBid: 10,
        minBid: 0.1,
      },
      status: "active",
    });
    
    // Target ROAS strategy
    createBidStrategy({
      name: "High ROAS",
      description: "Optimizes for return on ad spend by adjusting bids based on conversion value",
      type: "target_roas",
      parameters: {
        targetRoas: 300, // 300%
        maxBid: 15,
        minBid: 0.1,
      },
      status: "active",
    });
    
    // Maximize Conversions strategy
    createBidStrategy({
      name: "Maximize Conversions",
      description: "Adjusts bids to get the most conversions within budget",
      type: "maximize_conversions",
      parameters: {
        maxBid: 20,
        minBid: 0.5,
      },
      status: "active",
    });
    
    // Maximize Clicks strategy
    createBidStrategy({
      name: "Maximize Clicks",
      description: "Adjusts bids to get the most clicks within budget",
      type: "maximize_clicks",
      parameters: {
        maxBid: 5,
        minBid: 0.1,
      },
      status: "active",
    });
    
    // Manual bidding with adjustments
    createBidStrategy({
      name: "Smart Manual",
      description: "Manual bidding with smart adjustments for device, time, and location",
      type: "manual",
      parameters: {
        maxBid: 10,
        minBid: 0.1,
        bidAdjustments: {
          device: {
            "mobile": 1.2,
            "desktop": 1.0,
            "tablet": 0.9,
          },
          dayOfWeek: {
            "monday": 1.1,
            "tuesday": 1.1,
            "wednesday": 1.1,
            "thursday": 1.1,
            "friday": 1.1,
            "saturday": 0.9,
            "sunday": 0.8,
          },
          hourOfDay: {
            "9": 1.2,
            "10": 1.2,
            "11": 1.2,
            "12": 1.2,
            "13": 1.2,
            "14": 1.2,
            "15": 1.2,
            "16": 1.2,
            "17": 1.2,
            "18": 1.1,
            "19": 1.0,
            "20": 0.9,
            "21": 0.8,
            "22": 0.7,
          },
        },
      },
      status: "active",
    });
  }
}

// Initialize default bid strategies
initializeDefaultBidStrategies();