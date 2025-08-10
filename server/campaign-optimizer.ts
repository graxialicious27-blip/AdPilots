import OpenAI from "openai";
import { storage } from "./storage";
import { type Campaign, type CampaignMetrics } from "@shared/schema";

// Get OpenAI client for AI-powered optimization recommendations
function getOpenAIClient() {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OpenAI API key not configured");
  }
  return new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });
}

// Interface for optimization recommendations
export interface OptimizationRecommendation {
  type: 'budget' | 'targeting' | 'creative' | 'schedule';
  description: string;
  impact: 'high' | 'medium' | 'low';
  confidence: number; // 0-1 scale
  suggestedAction: string;
  automaticApplication: boolean; // Whether this can be applied automatically
}

// Interface for campaign performance metrics
export interface CampaignPerformanceMetrics {
  impressions: number;
  clicks: number;
  ctr: number;
  cpc: number;
  conversions: number;
  conversionRate: number;
  costPerConversion: number;
  roi: number;
  engagementRate?: number;
  bounceRate?: number;
  averageSessionDuration?: number;
}

// Interface for optimization parameters
export interface OptimizationParameters {
  targetCPA?: number; // Target cost per acquisition
  targetROAS?: number; // Target return on ad spend
  maxBudgetAdjustment?: number; // Maximum percentage to adjust budget
  optimizationGoal: 'conversions' | 'clicks' | 'impressions' | 'engagement';
  riskTolerance: 'low' | 'medium' | 'high';
  enableAutomaticOptimization: boolean;
}

/**
 * Analyzes campaign performance and generates optimization recommendations
 */
export async function analyzeCampaignPerformance(
  campaignId: string,
  optimizationParams?: OptimizationParameters
): Promise<{
  metrics: CampaignPerformanceMetrics;
  recommendations: OptimizationRecommendation[];
}> {
  // Get campaign and its metrics
  const campaign = await storage.getCampaign(campaignId);
  if (!campaign) {
    throw new Error("Campaign not found");
  }

  const metrics = await storage.getCampaignMetrics(campaignId);
  
  // Calculate performance metrics
  const performanceMetrics = calculatePerformanceMetrics(campaign, metrics);
  
  // Generate optimization recommendations
  const recommendations = await generateOptimizationRecommendations(
    campaign,
    performanceMetrics,
    optimizationParams
  );
  
  return {
    metrics: performanceMetrics,
    recommendations,
  };
}

/**
 * Calculates key performance metrics for a campaign
 */
function calculatePerformanceMetrics(
  campaign: Campaign,
  metricsData: CampaignMetrics[]
): CampaignPerformanceMetrics {
  // Default values
  const defaultMetrics: CampaignPerformanceMetrics = {
    impressions: 0,
    clicks: 0,
    ctr: 0,
    cpc: 0,
    conversions: 0,
    conversionRate: 0,
    costPerConversion: 0,
    roi: 0,
    engagementRate: 0,
    bounceRate: 0,
    averageSessionDuration: 0,
  };
  
  if (metricsData.length === 0) {
    return defaultMetrics;
  }
  
  // Aggregate metrics
  const totalImpressions = metricsData.reduce((sum, m) => sum + m.impressions, 0);
  const totalClicks = metricsData.reduce((sum, m) => sum + m.clicks, 0);
  const totalConversions = metricsData.reduce((sum, m) => sum + (m.conversions || 0), 0);
  const totalCost = metricsData.reduce((sum, m) => sum + parseFloat(m.cost), 0);
  
  // Calculate derived metrics
  const ctr = totalImpressions > 0 ? (totalClicks / totalImpressions) * 100 : 0;
  const cpc = totalClicks > 0 ? totalCost / totalClicks : 0;
  const conversionRate = totalClicks > 0 ? (totalConversions / totalClicks) * 100 : 0;
  const costPerConversion = totalConversions > 0 ? totalCost / totalConversions : 0;
  
  // Assume revenue is 3x the cost for demo purposes (in a real app, this would come from actual revenue data)
  const estimatedRevenue = totalConversions * (costPerConversion * 3);
  const roi = totalCost > 0 ? ((estimatedRevenue - totalCost) / totalCost) * 100 : 0;
  
  return {
    impressions: totalImpressions,
    clicks: totalClicks,
    ctr,
    cpc,
    conversions: totalConversions,
    conversionRate,
    costPerConversion,
    roi,
    // Mock values for demo purposes
    engagementRate: 15.2,
    bounceRate: 55.7,
    averageSessionDuration: 78.3, // seconds
  };
}

/**
 * Generates optimization recommendations based on campaign performance
 */
async function generateOptimizationRecommendations(
  campaign: Campaign,
  metrics: CampaignPerformanceMetrics,
  params?: OptimizationParameters
): Promise<OptimizationRecommendation[]> {
  const recommendations: OptimizationRecommendation[] = [];
  
  // Rule-based recommendations
  addRuleBasedRecommendations(campaign, metrics, recommendations, params);
  
  // AI-powered recommendations
  try {
    const aiRecommendations = await generateAIRecommendations(campaign, metrics, params);
    recommendations.push(...aiRecommendations);
  } catch (error) {
    console.error("Error generating AI recommendations:", error);
    // Continue with rule-based recommendations if AI fails
  }
  
  return recommendations;
}

/**
 * Adds rule-based optimization recommendations
 */
function addRuleBasedRecommendations(
  campaign: Campaign,
  metrics: CampaignPerformanceMetrics,
  recommendations: OptimizationRecommendation[],
  params?: OptimizationParameters
): void {
  // Budget optimization
  if (metrics.roi > 200) {
    recommendations.push({
      type: 'budget',
      description: 'Campaign is performing exceptionally well with high ROI',
      impact: 'high',
      confidence: 0.9,
      suggestedAction: `Increase daily budget by 20% from $${campaign.dailyBudget} to $${(parseFloat(campaign.dailyBudget) * 1.2).toFixed(2)}`,
      automaticApplication: true
    });
  } else if (metrics.roi < 0 && metrics.impressions > 1000) {
    recommendations.push({
      type: 'budget',
      description: 'Campaign is not profitable with negative ROI',
      impact: 'high',
      confidence: 0.85,
      suggestedAction: `Decrease daily budget by 30% from $${campaign.dailyBudget} to $${(parseFloat(campaign.dailyBudget) * 0.7).toFixed(2)}`,
      automaticApplication: true
    });
  }
  
  // Targeting optimization
  if (metrics.ctr < 1.0 && metrics.impressions > 1000) {
    recommendations.push({
      type: 'targeting',
      description: 'Low click-through rate indicates targeting issues',
      impact: 'medium',
      confidence: 0.75,
      suggestedAction: 'Refine audience targeting to focus on higher-performing segments',
      automaticApplication: false
    });
  }
  
  // Creative optimization
  if (metrics.engagementRate && metrics.engagementRate < 10 && metrics.impressions > 500) {
    recommendations.push({
      type: 'creative',
      description: 'Low engagement rate suggests ad creative needs improvement',
      impact: 'medium',
      confidence: 0.8,
      suggestedAction: 'Test new ad creatives with more compelling visuals and copy',
      automaticApplication: false
    });
  }
  
  // Schedule optimization
  if (campaign.metrics && campaign.metrics.hourlyPerformance) {
    const hourlyData = campaign.metrics.hourlyPerformance as Record<string, number>;
    const lowPerformanceHours = Object.entries(hourlyData)
      .filter(([_, value]) => value < 0.5) // Assuming value is normalized performance
      .map(([hour]) => hour);
    
    if (lowPerformanceHours.length > 0) {
      recommendations.push({
        type: 'schedule',
        description: 'Some hours show consistently low performance',
        impact: 'medium',
        confidence: 0.7,
        suggestedAction: `Reduce budget allocation during low-performing hours: ${lowPerformanceHours.join(', ')}`,
        automaticApplication: true
      });
    }
  }
}

/**
 * Generates AI-powered optimization recommendations
 */
async function generateAIRecommendations(
  campaign: Campaign,
  metrics: CampaignPerformanceMetrics,
  params?: OptimizationParameters
): Promise<OptimizationRecommendation[]> {
  const prompt = `Analyze this ad campaign performance and provide optimization recommendations:

Campaign Details:
- Name: ${campaign.name}
- Objective: ${campaign.objective}
- Platforms: ${campaign.platforms.join(', ')}
- Daily Budget: $${campaign.dailyBudget}
- Target Audience: ${JSON.stringify(campaign.targetAudience)}

Performance Metrics:
- Impressions: ${metrics.impressions}
- Clicks: ${metrics.clicks}
- CTR: ${metrics.ctr.toFixed(2)}%
- CPC: $${metrics.cpc.toFixed(2)}
- Conversions: ${metrics.conversions}
- Conversion Rate: ${metrics.conversionRate.toFixed(2)}%
- Cost Per Conversion: $${metrics.costPerConversion.toFixed(2)}
- ROI: ${metrics.roi.toFixed(2)}%

Optimization Parameters:
- Optimization Goal: ${params?.optimizationGoal || 'conversions'}
- Risk Tolerance: ${params?.riskTolerance || 'medium'}

Provide 2-3 specific, actionable optimization recommendations in JSON format with these fields:
- type: One of 'budget', 'targeting', 'creative', or 'schedule'
- description: Brief explanation of the issue
- impact: Expected impact level ('high', 'medium', 'low')
- confidence: Confidence score (0-1)
- suggestedAction: Specific action to take
- automaticApplication: Whether this can be applied automatically (true/false)`;

  try {
    const openai = getOpenAIClient();
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are an expert digital marketing analyst specializing in campaign optimization. Provide data-driven, actionable recommendations to improve campaign performance."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      response_format: { type: "json_object" },
      temperature: 0.4,
    });

    const result = JSON.parse(response.choices[0].message.content || '{}');
    return result.recommendations || [];
  } catch (error) {
    console.error('Error generating AI recommendations:', error);
    return [];
  }
}

/**
 * Applies optimization recommendations automatically
 */
export async function applyOptimizationRecommendations(
  campaignId: string,
  recommendations: OptimizationRecommendation[],
  autoApplyOnly: boolean = true
): Promise<{
  appliedRecommendations: OptimizationRecommendation[];
  campaign: Campaign;
}> {
  const campaign = await storage.getCampaign(campaignId);
  if (!campaign) {
    throw new Error("Campaign not found");
  }
  
  const recommendationsToApply = autoApplyOnly
    ? recommendations.filter(r => r.automaticApplication)
    : recommendations;
  
  const updates: Partial<Campaign> = {};
  
  for (const recommendation of recommendationsToApply) {
    switch (recommendation.type) {
      case 'budget':
        if (recommendation.suggestedAction.includes('Increase daily budget')) {
          const newBudget = parseFloat(campaign.dailyBudget) * 1.2;
          updates.dailyBudget = newBudget.toFixed(2);
        } else if (recommendation.suggestedAction.includes('Decrease daily budget')) {
          const newBudget = parseFloat(campaign.dailyBudget) * 0.7;
          updates.dailyBudget = newBudget.toFixed(2);
        }
        break;
        
      case 'schedule':
        // Update campaign schedule settings
        if (!updates.metrics) {
          updates.metrics = { ...campaign.metrics };
        }
        if (!updates.metrics.optimizedSchedule) {
          updates.metrics.optimizedSchedule = {};
        }
        
        // Extract hours from recommendation
        const hourMatch = recommendation.suggestedAction.match(/hours: ([\d, ]+)/);
        if (hourMatch && hourMatch[1]) {
          const hours = hourMatch[1].split(',').map(h => h.trim());
          hours.forEach(hour => {
            updates.metrics!.optimizedSchedule![hour] = 0.5; // Reduce budget by 50% for these hours
          });
        }
        break;
        
      // Other recommendation types would be handled here
      // For targeting and creative, we might need to call external APIs or services
    }
  }
  
  // Apply updates to the campaign
  const updatedCampaign = await storage.updateCampaign(campaignId, updates);
  if (!updatedCampaign) {
    throw new Error("Failed to update campaign");
  }
  
  return {
    appliedRecommendations: recommendationsToApply,
    campaign: updatedCampaign,
  };
}

/**
 * Schedules automatic optimization for a campaign
 */
export function scheduleOptimization(
  campaignId: string,
  frequency: 'hourly' | 'daily' | 'weekly' = 'daily',
  params?: OptimizationParameters
): void {
  // In a production environment, this would use a job scheduler like node-cron
  // For this demo, we'll just log the scheduling
  console.log(`Scheduled optimization for campaign ${campaignId} with ${frequency} frequency`);
  
  // Example implementation with setInterval (not recommended for production)
  const intervals = {
    hourly: 60 * 60 * 1000,
    daily: 24 * 60 * 60 * 1000,
    weekly: 7 * 24 * 60 * 60 * 1000,
  };
  
  const interval = setInterval(async () => {
    try {
      console.log(`Running scheduled optimization for campaign ${campaignId}`);
      const analysis = await analyzeCampaignPerformance(campaignId, params);
      await applyOptimizationRecommendations(campaignId, analysis.recommendations, true);
    } catch (error) {
      console.error(`Error in scheduled optimization for campaign ${campaignId}:`, error);
    }
  }, intervals[frequency]);
  
  // Store the interval reference somewhere to be able to clear it later
  // This is just a simple example - in production you'd use a proper job scheduler
  (global as any).optimizationIntervals = (global as any).optimizationIntervals || {};
  (global as any).optimizationIntervals[campaignId] = interval;
}

/**
 * Cancels scheduled optimization for a campaign
 */
export function cancelScheduledOptimization(campaignId: string): boolean {
  if ((global as any).optimizationIntervals && (global as any).optimizationIntervals[campaignId]) {
    clearInterval((global as any).optimizationIntervals[campaignId]);
    delete (global as any).optimizationIntervals[campaignId];
    return true;
  }
  return false;
}