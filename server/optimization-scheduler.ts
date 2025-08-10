import { storage } from "./storage";
import { analyzeCampaignPerformance, applyOptimizationRecommendations } from "./campaign-optimizer";
import { analyzeAudiencePerformance, applyAudienceRecommendations } from "./audience-optimizer";
import { analyzeBudgetAllocation, applyBudgetRecommendation } from "./budget-optimizer";
import { analyzeBidding, applyBidRecommendation } from "./bid-optimizer";

/**
 * Interface for scheduled optimization job
 */
export interface ScheduledOptimization {
  id: string;
  campaignId: string;
  type: "general" | "audience" | "budget" | "bidding" | "creative";
  frequency: "hourly" | "daily" | "weekly" | "monthly";
  lastRun: Date | null;
  nextRun: Date;
  parameters: Record<string, any>;
  status: "active" | "paused" | "completed" | "failed";
  createdAt: Date;
  updatedAt: Date;
  results?: {
    runDate: Date;
    changes: string[];
    metrics: {
      before: Record<string, any>;
      after: Record<string, any>;
    };
  }[];
}

// In-memory storage for scheduled optimizations
const scheduledOptimizations = new Map<string, ScheduledOptimization>();

// Map to store timeout IDs for each scheduled optimization
const optimizationTimeouts = new Map<string, NodeJS.Timeout>();

/**
 * Creates a new scheduled optimization
 */
export function scheduleOptimization(
  campaignId: string,
  type: ScheduledOptimization["type"],
  frequency: ScheduledOptimization["frequency"],
  parameters: Record<string, any> = {}
): ScheduledOptimization {
  const now = new Date();
  const id = `schedule-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  
  // Calculate next run time based on frequency
  const nextRun = calculateNextRunTime(now, frequency);
  
  const newSchedule: ScheduledOptimization = {
    id,
    campaignId,
    type,
    frequency,
    lastRun: null,
    nextRun,
    parameters,
    status: "active",
    createdAt: now,
    updatedAt: now,
    results: [],
  };
  
  scheduledOptimizations.set(id, newSchedule);
  
  // Schedule the optimization
  scheduleNextRun(newSchedule);
  
  return newSchedule;
}

/**
 * Gets all scheduled optimizations for a campaign
 */
export function getScheduledOptimizationsByCampaign(campaignId: string): ScheduledOptimization[] {
  return Array.from(scheduledOptimizations.values())
    .filter(schedule => schedule.campaignId === campaignId);
}

/**
 * Gets a specific scheduled optimization by ID
 */
export function getScheduledOptimization(id: string): ScheduledOptimization | undefined {
  return scheduledOptimizations.get(id);
}

/**
 * Updates a scheduled optimization
 */
export function updateScheduledOptimization(
  id: string,
  updates: Partial<ScheduledOptimization>
): ScheduledOptimization | undefined {
  const schedule = scheduledOptimizations.get(id);
  if (!schedule) return undefined;
  
  // Cancel existing timeout if frequency or status is changing
  if (
    (updates.frequency && updates.frequency !== schedule.frequency) ||
    (updates.status && updates.status !== schedule.status)
  ) {
    cancelScheduledRun(id);
  }
  
  const updatedSchedule = {
    ...schedule,
    ...updates,
    updatedAt: new Date(),
  };
  
  scheduledOptimizations.set(id, updatedSchedule);
  
  // Reschedule if active
  if (updatedSchedule.status === "active") {
    scheduleNextRun(updatedSchedule);
  }
  
  return updatedSchedule;
}

/**
 * Deletes a scheduled optimization
 */
export function deleteScheduledOptimization(id: string): boolean {
  // Cancel any pending timeout
  cancelScheduledRun(id);
  
  return scheduledOptimizations.delete(id);
}

/**
 * Pauses a scheduled optimization
 */
export function pauseScheduledOptimization(id: string): ScheduledOptimization | undefined {
  return updateScheduledOptimization(id, { status: "paused" });
}

/**
 * Resumes a scheduled optimization
 */
export function resumeScheduledOptimization(id: string): ScheduledOptimization | undefined {
  return updateScheduledOptimization(id, { status: "active" });
}

/**
 * Runs a scheduled optimization immediately
 */
export async function runScheduledOptimizationNow(id: string): Promise<ScheduledOptimization | undefined> {
  const schedule = scheduledOptimizations.get(id);
  if (!schedule) return undefined;
  
  // Cancel any pending timeout
  cancelScheduledRun(id);
  
  // Run the optimization
  await executeOptimization(schedule);
  
  // Reschedule next run
  const updatedSchedule = scheduledOptimizations.get(id);
  if (updatedSchedule && updatedSchedule.status === "active") {
    scheduleNextRun(updatedSchedule);
  }
  
  return updatedSchedule;
}

/**
 * Calculates the next run time based on frequency
 */
function calculateNextRunTime(fromDate: Date, frequency: ScheduledOptimization["frequency"]): Date {
  const nextRun = new Date(fromDate);
  
  switch (frequency) {
    case "hourly":
      nextRun.setHours(nextRun.getHours() + 1);
      break;
    case "daily":
      nextRun.setDate(nextRun.getDate() + 1);
      // Set to 3 AM for daily runs
      nextRun.setHours(3, 0, 0, 0);
      break;
    case "weekly":
      // Set to next Monday at 3 AM
      nextRun.setDate(nextRun.getDate() + (8 - nextRun.getDay()) % 7);
      nextRun.setHours(3, 0, 0, 0);
      break;
    case "monthly":
      // Set to 1st of next month at 3 AM
      nextRun.setMonth(nextRun.getMonth() + 1);
      nextRun.setDate(1);
      nextRun.setHours(3, 0, 0, 0);
      break;
  }
  
  return nextRun;
}

/**
 * Schedules the next run for an optimization
 */
function scheduleNextRun(schedule: ScheduledOptimization): void {
  // Cancel any existing timeout
  cancelScheduledRun(schedule.id);
  
  // Only schedule if the optimization is active
  if (schedule.status !== "active") return;
  
  const now = new Date();
  let nextRun = schedule.nextRun;
  
  // If next run is in the past, calculate a new next run time
  if (nextRun <= now) {
    nextRun = calculateNextRunTime(now, schedule.frequency);
    
    // Update the schedule with the new next run time
    const updatedSchedule = {
      ...schedule,
      nextRun,
      updatedAt: now,
    };
    
    scheduledOptimizations.set(schedule.id, updatedSchedule);
  }
  
  // Calculate delay in milliseconds
  const delay = nextRun.getTime() - now.getTime();
  
  // Schedule the optimization
  const timeoutId = setTimeout(async () => {
    await executeOptimization(schedule);
    
    // Schedule the next run
    const updatedSchedule = scheduledOptimizations.get(schedule.id);
    if (updatedSchedule && updatedSchedule.status === "active") {
      scheduleNextRun(updatedSchedule);
    }
  }, delay);
  
  // Store the timeout ID
  optimizationTimeouts.set(schedule.id, timeoutId);
}

/**
 * Cancels a scheduled run
 */
function cancelScheduledRun(id: string): void {
  const timeoutId = optimizationTimeouts.get(id);
  if (timeoutId) {
    clearTimeout(timeoutId);
    optimizationTimeouts.delete(id);
  }
}

/**
 * Executes an optimization based on its type
 */
async function executeOptimization(schedule: ScheduledOptimization): Promise<void> {
  try {
    const { campaignId, type, parameters } = schedule;
    
    // Get campaign and metrics before optimization
    const campaign = await storage.getCampaign(campaignId);
    if (!campaign) {
      throw new Error(`Campaign ${campaignId} not found`);
    }
    
    const metricsBefore = await storage.getCampaignMetrics(campaignId);
    
    // Store changes made by the optimization
    const changes: string[] = [];
    
    // Execute optimization based on type
    switch (type) {
      case "general":
        // General campaign optimization
        const generalAnalysis = await analyzeCampaignPerformance(campaignId);
        
        // Apply recommendations if automatic application is enabled
        if (parameters.autoApply) {
          const recommendationsToApply = generalAnalysis.recommendations
            .filter(rec => rec.impact === "high" || (parameters.applyMediumImpact && rec.impact === "medium"))
            .map(rec => rec.id);
          
          if (recommendationsToApply.length > 0) {
            await applyOptimizationRecommendations(campaignId, recommendationsToApply);
            changes.push(`Applied ${recommendationsToApply.length} general optimization recommendations`);
          }
        }
        break;
        
      case "audience":
        // Audience optimization
        const audienceAnalysis = await analyzeAudiencePerformance(campaignId);
        
        // Apply audience recommendations if automatic application is enabled
        if (parameters.autoApply) {
          const audienceRecommendations = await generateAudienceRecommendations(campaignId);
          await applyAudienceRecommendations(campaignId, audienceRecommendations.recommendedTargeting);
          changes.push(`Updated audience targeting based on performance data`);
        }
        break;
        
      case "budget":
        // Budget optimization
        const budgetAnalysis = await analyzeBudgetAllocation(campaignId, parameters);
        
        // Apply budget recommendations if automatic application is enabled
        if (parameters.autoApply && Math.abs(budgetAnalysis.changePercentage) >= parameters.minChangeThreshold) {
          await applyBudgetRecommendation(campaignId, budgetAnalysis.recommendedDailyBudget);
          changes.push(`Updated daily budget from $${budgetAnalysis.currentDailyBudget.toFixed(2)} to $${budgetAnalysis.recommendedDailyBudget.toFixed(2)}`);
        }
        break;
        
      case "bidding":
        // Bid optimization
        const biddingAnalysis = await analyzeBidding(campaignId, parameters);
        
        // Apply bid recommendations if automatic application is enabled
        if (parameters.autoApply && Math.abs(biddingAnalysis.changePercentage) >= parameters.minChangeThreshold) {
          await applyBidRecommendation(campaignId, biddingAnalysis.recommendedBid);
          changes.push(`Updated bid from $${biddingAnalysis.currentBid.toFixed(2)} to $${biddingAnalysis.recommendedBid.toFixed(2)}`);
        }
        break;
        
      case "creative":
        // Creative optimization (ad copy)
        // This would typically involve A/B testing or AI-powered creative optimization
        // For this demo, we'll just log that it ran
        changes.push(`Creative optimization analysis completed`);
        break;
    }
    
    // Get metrics after optimization
    const metricsAfter = await storage.getCampaignMetrics(campaignId);
    
    // Update the scheduled optimization with results
    const now = new Date();
    const updatedSchedule = {
      ...schedule,
      lastRun: now,
      nextRun: calculateNextRunTime(now, schedule.frequency),
      updatedAt: now,
      results: [
        {
          runDate: now,
          changes,
          metrics: {
            before: metricsBefore,
            after: metricsAfter,
          },
        },
        ...(schedule.results || []),
      ].slice(0, 10), // Keep only the last 10 results
    };
    
    scheduledOptimizations.set(schedule.id, updatedSchedule);
  } catch (error) {
    console.error(`Error executing optimization ${schedule.id}:`, error);
    
    // Update the scheduled optimization with error status
    const now = new Date();
    const updatedSchedule = {
      ...schedule,
      lastRun: now,
      nextRun: calculateNextRunTime(now, schedule.frequency),
      status: "failed",
      updatedAt: now,
    };
    
    scheduledOptimizations.set(schedule.id, updatedSchedule);
  }
}

/**
 * Initializes the optimization scheduler
 * This should be called when the server starts
 */
export function initializeOptimizationScheduler(): void {
  // Schedule all active optimizations
  for (const schedule of scheduledOptimizations.values()) {
    if (schedule.status === "active") {
      scheduleNextRun(schedule);
    }
  }
  
  console.log("Optimization scheduler initialized");
}

// Function to generate audience recommendations (imported from audience-optimizer)
async function generateAudienceRecommendations(campaignId: string) {
  // This is a wrapper function to avoid circular dependencies
  // In a real implementation, this would be imported directly
  return await import("./audience-optimizer").then(module => {
    return module.generateAudienceRecommendations(campaignId);
  });
}