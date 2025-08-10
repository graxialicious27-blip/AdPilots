import OpenAI from "openai";
import { storage } from "./storage";
import { type Campaign, type CampaignMetrics } from "@shared/schema";

// Get OpenAI client for AI-powered audience insights
function getOpenAIClient() {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OpenAI API key not configured");
  }
  return new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });
}

// Interface for audience segment
export interface AudienceSegment {
  id: string;
  name: string;
  description: string;
  criteria: {
    ageRange?: { min: number; max: number };
    locations?: string[];
    interests?: string[];
    behaviors?: string[];
    demographics?: Record<string, any>;
    customAudience?: boolean;
  };
  size?: number; // Estimated audience size
  performance?: {
    impressions: number;
    clicks: number;
    ctr: number;
    conversions: number;
    conversionRate: number;
    costPerConversion: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

// Interface for audience insights
export interface AudienceInsights {
  topPerformingSegments: AudienceSegment[];
  underperformingSegments: AudienceSegment[];
  recommendedSegments: AudienceSegment[];
  audienceOverlap: Record<string, number>; // Segment ID to overlap percentage
  insights: string[];
}

// In-memory storage for audience segments
const audienceSegments = new Map<string, AudienceSegment>();

/**
 * Creates a new audience segment
 */
export function createAudienceSegment(segment: Omit<AudienceSegment, 'id' | 'createdAt' | 'updatedAt'>): AudienceSegment {
  const now = new Date();
  const id = `segment-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  
  const newSegment: AudienceSegment = {
    ...segment,
    id,
    createdAt: now,
    updatedAt: now,
  };
  
  audienceSegments.set(id, newSegment);
  return newSegment;
}

/**
 * Gets all audience segments
 */
export function getAllAudienceSegments(): AudienceSegment[] {
  return Array.from(audienceSegments.values());
}

/**
 * Gets a specific audience segment by ID
 */
export function getAudienceSegment(id: string): AudienceSegment | undefined {
  return audienceSegments.get(id);
}

/**
 * Updates an audience segment
 */
export function updateAudienceSegment(id: string, updates: Partial<AudienceSegment>): AudienceSegment | undefined {
  const segment = audienceSegments.get(id);
  if (!segment) return undefined;
  
  const updatedSegment = {
    ...segment,
    ...updates,
    updatedAt: new Date(),
  };
  
  audienceSegments.set(id, updatedSegment);
  return updatedSegment;
}

/**
 * Deletes an audience segment
 */
export function deleteAudienceSegment(id: string): boolean {
  return audienceSegments.delete(id);
}

/**
 * Analyzes campaign performance by audience segment
 */
export async function analyzeAudiencePerformance(campaignId: string): Promise<AudienceInsights> {
  // Get campaign and its metrics
  const campaign = await storage.getCampaign(campaignId);
  if (!campaign) {
    throw new Error("Campaign not found");
  }

  const metrics = await storage.getCampaignMetrics(campaignId);
  
  // In a real implementation, we would analyze metrics by audience segment
  // For this demo, we'll generate some sample insights
  
  // Create some sample segments based on the campaign's target audience
  const baseAudience = campaign.targetAudience;
  
  // Create segments
  const segments: AudienceSegment[] = [];
  
  // Core audience segment (based on campaign targeting)
  segments.push({
    id: `segment-core-${campaignId}`,
    name: "Core Target Audience",
    description: "The primary audience as defined in the campaign settings",
    criteria: {
      ageRange: baseAudience.ageRange,
      locations: [baseAudience.location],
      interests: baseAudience.interests,
    },
    size: 1000000, // Mock value
    performance: {
      impressions: 250000,
      clicks: 7500,
      ctr: 3.0,
      conversions: 375,
      conversionRate: 5.0,
      costPerConversion: 8.0,
    },
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  
  // Younger audience segment
  const youngerAgeMin = Math.max(18, baseAudience.ageRange.min - 7);
  const youngerAgeMax = baseAudience.ageRange.min - 1;
  
  if (youngerAgeMin < youngerAgeMax) {
    segments.push({
      id: `segment-younger-${campaignId}`,
      name: "Younger Audience",
      description: `Younger audience aged ${youngerAgeMin}-${youngerAgeMax}`,
      criteria: {
        ageRange: { min: youngerAgeMin, max: youngerAgeMax },
        locations: [baseAudience.location],
        interests: baseAudience.interests,
      },
      size: 750000, // Mock value
      performance: {
        impressions: 180000,
        clicks: 6300,
        ctr: 3.5,
        conversions: 252,
        conversionRate: 4.0,
        costPerConversion: 10.0,
      },
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }
  
  // Older audience segment
  const olderAgeMin = baseAudience.ageRange.max + 1;
  const olderAgeMax = Math.min(65, baseAudience.ageRange.max + 7);
  
  if (olderAgeMin < olderAgeMax) {
    segments.push({
      id: `segment-older-${campaignId}`,
      name: "Older Audience",
      description: `Older audience aged ${olderAgeMin}-${olderAgeMax}`,
      criteria: {
        ageRange: { min: olderAgeMin, max: olderAgeMax },
        locations: [baseAudience.location],
        interests: baseAudience.interests,
      },
      size: 500000, // Mock value
      performance: {
        impressions: 120000,
        clicks: 3000,
        ctr: 2.5,
        conversions: 90,
        conversionRate: 3.0,
        costPerConversion: 15.0,
      },
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }
  
  // Interest-based segments
  if (baseAudience.interests && baseAudience.interests.length > 0) {
    // Create segments for each interest
    for (const interest of baseAudience.interests) {
      // Random performance metrics for demo purposes
      const ctr = 2 + Math.random() * 3; // 2-5%
      const conversionRate = 2 + Math.random() * 6; // 2-8%
      const impressions = Math.floor(50000 + Math.random() * 150000);
      const clicks = Math.floor(impressions * (ctr / 100));
      const conversions = Math.floor(clicks * (conversionRate / 100));
      const costPerConversion = 5 + Math.random() * 15; // $5-$20
      
      segments.push({
        id: `segment-interest-${interest}-${campaignId}`,
        name: `${interest.charAt(0).toUpperCase() + interest.slice(1)} Enthusiasts`,
        description: `Audience specifically interested in ${interest}`,
        criteria: {
          ageRange: baseAudience.ageRange,
          locations: [baseAudience.location],
          interests: [interest],
        },
        size: Math.floor(200000 + Math.random() * 500000), // Mock value
        performance: {
          impressions,
          clicks,
          ctr,
          conversions,
          conversionRate,
          costPerConversion,
        },
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }
  }
  
  // Sort segments by performance (conversion rate)
  segments.sort((a, b) => {
    if (!a.performance || !b.performance) return 0;
    return b.performance.conversionRate - a.performance.conversionRate;
  });
  
  // Generate audience overlap data (mock data)
  const audienceOverlap: Record<string, number> = {};
  for (const segment of segments) {
    for (const otherSegment of segments) {
      if (segment.id !== otherSegment.id) {
        const overlapKey = `${segment.id}-${otherSegment.id}`;
        if (!audienceOverlap[overlapKey]) {
          // Generate a random overlap percentage between 10% and 70%
          audienceOverlap[overlapKey] = Math.floor(10 + Math.random() * 60);
        }
      }
    }
  }
  
  // Generate insights
  const insights = await generateAudienceInsights(campaign, segments);
  
  return {
    topPerformingSegments: segments.slice(0, 3),
    underperformingSegments: segments.slice(-2),
    recommendedSegments: segments.slice(0, 2),
    audienceOverlap,
    insights,
  };
}

/**
 * Generates AI-powered audience insights
 */
async function generateAudienceInsights(
  campaign: Campaign,
  segments: AudienceSegment[]
): Promise<string[]> {
  // If no OpenAI API key is configured, return static insights
  if (!process.env.OPENAI_API_KEY) {
    return [
      "Younger audiences show higher engagement rates but lower conversion values.",
      "Interest-specific targeting yields better conversion rates than broad demographic targeting.",
      "Consider expanding your audience to include related interests for better reach.",
      "Audience segments with multiple interests show higher lifetime value.",
    ];
  }
  
  // Prepare data for the AI model
  const segmentData = segments.map(s => ({
    name: s.name,
    description: s.description,
    criteria: s.criteria,
    performance: s.performance,
  }));
  
  const prompt = `Analyze these audience segments for a ${campaign.objective} campaign and provide strategic insights:

Campaign Details:
- Name: ${campaign.name}
- Objective: ${campaign.objective}
- Platforms: ${campaign.platforms.join(', ')}

Audience Segments:
${JSON.stringify(segmentData, null, 2)}

Provide 4-5 specific, actionable insights about:
1. Which audience segments are performing best and why
2. Opportunities to optimize targeting
3. Recommendations for audience expansion or refinement
4. Patterns in audience behavior or preferences

Format your response as a JSON array of insight strings.`;

  try {
    const openai = getOpenAIClient();
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are an expert in digital marketing audience analysis. Provide data-driven, actionable insights about audience performance and targeting opportunities."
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
    return result.insights || [];
  } catch (error) {
    console.error('Error generating audience insights:', error);
    return [
      "Younger audiences show higher engagement rates but lower conversion values.",
      "Interest-specific targeting yields better conversion rates than broad demographic targeting.",
      "Consider expanding your audience to include related interests for better reach.",
      "Audience segments with multiple interests show higher lifetime value.",
    ];
  }
}

/**
 * Generates recommended audience targeting based on performance data
 */
export async function generateAudienceRecommendations(
  campaignId: string
): Promise<{
  currentTargeting: any;
  recommendedTargeting: any;
  expectedImprovements: {
    ctr: number;
    conversionRate: number;
    costPerConversion: number;
  };
  reasoning: string[];
}> {
  // Get campaign
  const campaign = await storage.getCampaign(campaignId);
  if (!campaign) {
    throw new Error("Campaign not found");
  }
  
  // Get audience insights
  const insights = await analyzeAudiencePerformance(campaignId);
  
  // Generate recommended targeting based on top performing segments
  const topSegments = insights.topPerformingSegments;
  
  // Combine criteria from top performing segments
  const recommendedTargeting = {
    ageRange: { min: 0, max: 0 },
    location: campaign.targetAudience.location,
    interests: new Set<string>(),
  };
  
  // Process age ranges
  const ageRanges = topSegments
    .filter(s => s.criteria.ageRange)
    .map(s => s.criteria.ageRange!);
  
  if (ageRanges.length > 0) {
    recommendedTargeting.ageRange.min = Math.min(...ageRanges.map(r => r.min));
    recommendedTargeting.ageRange.max = Math.max(...ageRanges.map(r => r.max));
  } else {
    recommendedTargeting.ageRange = { ...campaign.targetAudience.ageRange };
  }
  
  // Process interests
  topSegments.forEach(segment => {
    if (segment.criteria.interests) {
      segment.criteria.interests.forEach(interest => {
        recommendedTargeting.interests.add(interest);
      });
    }
  });
  
  // Add any missing interests from original targeting that performed well
  campaign.targetAudience.interests.forEach(interest => {
    const interestSegment = segments.find(s => 
      s.criteria.interests && 
      s.criteria.interests.includes(interest) &&
      s.performance && 
      s.performance.conversionRate > 3.0
    );
    
    if (interestSegment) {
      recommendedTargeting.interests.add(interest);
    }
  });
  
  // Calculate expected improvements
  const avgCurrentCTR = campaign.metrics && campaign.metrics.ctr ? campaign.metrics.ctr : 2.0;
  const avgCurrentConvRate = campaign.metrics && campaign.metrics.conversionRate ? campaign.metrics.conversionRate : 3.0;
  const avgCurrentCostPerConv = campaign.metrics && campaign.metrics.costPerConversion ? campaign.metrics.costPerConversion : 12.0;
  
  const avgTopSegmentCTR = topSegments.reduce((sum, s) => sum + (s.performance?.ctr || 0), 0) / topSegments.length;
  const avgTopSegmentConvRate = topSegments.reduce((sum, s) => sum + (s.performance?.conversionRate || 0), 0) / topSegments.length;
  const avgTopSegmentCostPerConv = topSegments.reduce((sum, s) => sum + (s.performance?.costPerConversion || 0), 0) / topSegments.length;
  
  // Expected improvements (conservative estimates)
  const expectedImprovements = {
    ctr: Math.min(avgTopSegmentCTR / avgCurrentCTR - 1, 0.5) * 100, // % improvement, capped at 50%
    conversionRate: Math.min(avgTopSegmentConvRate / avgCurrentConvRate - 1, 0.5) * 100, // % improvement, capped at 50%
    costPerConversion: Math.min(1 - avgTopSegmentCostPerConv / avgCurrentCostPerConv, 0.3) * 100, // % reduction, capped at 30%
  };
  
  // Generate reasoning
  const reasoning = [
    `Age range expanded to ${recommendedTargeting.ageRange.min}-${recommendedTargeting.ageRange.max} based on performance data.`,
    `Selected ${Array.from(recommendedTargeting.interests).length} high-performing interests from top segments.`,
    `Expected CTR improvement of ${expectedImprovements.ctr.toFixed(1)}% based on top segment performance.`,
    `Expected conversion rate improvement of ${expectedImprovements.conversionRate.toFixed(1)}% based on top segment performance.`,
    `Expected cost per conversion reduction of ${expectedImprovements.costPerConversion.toFixed(1)}% based on top segment performance.`,
  ];
  
  return {
    currentTargeting: campaign.targetAudience,
    recommendedTargeting: {
      ...recommendedTargeting,
      interests: Array.from(recommendedTargeting.interests)
    },
    expectedImprovements,
    reasoning,
  };
}

/**
 * Applies recommended audience targeting to a campaign
 */
export async function applyAudienceRecommendations(
  campaignId: string,
  targeting: any
): Promise<Campaign> {
  // Get campaign
  const campaign = await storage.getCampaign(campaignId);
  if (!campaign) {
    throw new Error("Campaign not found");
  }
  
  // Update campaign with new targeting
  const updatedCampaign = await storage.updateCampaign(campaignId, {
    targetAudience: targeting,
  });
  
  if (!updatedCampaign) {
    throw new Error("Failed to update campaign targeting");
  }
  
  return updatedCampaign;
}