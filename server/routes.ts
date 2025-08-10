import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertCampaignSchema, insertAdTemplateSchema, insertPaymentSchema } from "@shared/schema";
import { z } from "zod";
import { generateAdCopy, optimizeAdCopy } from "./ai-copy-generator";
import { analyzeCampaignPerformance, applyOptimizationRecommendations, OptimizationParameters } from "./campaign-optimizer";
import { scheduleOptimization, getScheduledOptimizationsByCampaign, getScheduledOptimization, updateScheduledOptimization, deleteScheduledOptimization, pauseScheduledOptimization, resumeScheduledOptimization, runScheduledOptimizationNow, initializeOptimizationScheduler } from "./optimization-scheduler";
import { createABTest, getABTest, getABTestsByCampaign, startABTest, stopABTest, analyzeABTest, completeABTest, deleteABTest, recordImpression, recordClick, recordConversion, recordCost } from "./ab-testing";
import { analyzeAudiencePerformance, generateAudienceRecommendations, applyAudienceRecommendations, createAudienceSegment, getAllAudienceSegments, getAudienceSegment, updateAudienceSegment, deleteAudienceSegment, AudienceSegment } from "./audience-optimizer";
import { analyzeBudgetAllocation, applyBudgetRecommendation, getBudgetRecommendationsHistory, analyzePlatformBudgetDistribution, BudgetOptimizationParameters } from "./budget-optimizer";
import { analyzeBidding, applyBidRecommendation, getBidRecommendationsHistory, createBidStrategy, getAllBidStrategies, getBidStrategy, updateBidStrategy, deleteBidStrategy, createBidAdjustments, BidOptimizationParameters, BidStrategy } from "./bid-optimizer";
import Stripe from "stripe";

if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error('Missing required Stripe secret: STRIPE_SECRET_KEY');
}
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: "2023-10-16",
});

export async function registerRoutes(app: Express): Promise<Server> {
  // Get dashboard stats
  app.get("/api/dashboard/stats", async (req, res) => {
    try {
      // For demo purposes, using the sample user ID
      const userId = "sample-user";
      const stats = await storage.getDashboardStats(userId);
      res.json(stats);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch dashboard stats" });
    }
  });

  // Get campaigns
  app.get("/api/campaigns", async (req, res) => {
    try {
      // For demo purposes, using the sample user ID
      const userId = "sample-user";
      const campaigns = await storage.getCampaigns(userId);
      res.json(campaigns);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch campaigns" });
    }
  });

  // Get single campaign
  app.get("/api/campaigns/:id", async (req, res) => {
    try {
      const campaign = await storage.getCampaign(req.params.id);
      if (!campaign) {
        return res.status(404).json({ message: "Campaign not found" });
      }
      res.json(campaign);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch campaign" });
    }
  });

  // Create campaign
  app.post("/api/campaigns", async (req, res) => {
    try {
      const validatedData = insertCampaignSchema.parse(req.body);
      // For demo purposes, using the sample user ID
      const userId = "sample-user";
      const campaign = await storage.createCampaign({ ...validatedData, userId });
      res.status(201).json(campaign);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create campaign" });
    }
  });

  // Update campaign
  app.patch("/api/campaigns/:id", async (req, res) => {
    try {
      const campaign = await storage.updateCampaign(req.params.id, req.body);
      if (!campaign) {
        return res.status(404).json({ message: "Campaign not found" });
      }
      res.json(campaign);
    } catch (error) {
      res.status(500).json({ message: "Failed to update campaign" });
    }
  });

  // Delete campaign
  app.delete("/api/campaigns/:id", async (req, res) => {
    try {
      const deleted = await storage.deleteCampaign(req.params.id);
      if (!deleted) {
        return res.status(404).json({ message: "Campaign not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete campaign" });
    }
  });

  // Get ad templates
  app.get("/api/templates", async (req, res) => {
    try {
      const templates = await storage.getAdTemplates();
      res.json(templates);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch templates" });
    }
  });

  // Create ad template
  app.post("/api/templates", async (req, res) => {
    try {
      const validatedData = insertAdTemplateSchema.parse(req.body);
      const template = await storage.createAdTemplate(validatedData);
      res.status(201).json(template);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create template" });
    }
  });

  // Get campaign metrics
  app.get("/api/campaigns/:id/metrics", async (req, res) => {
    try {
      const metrics = await storage.getCampaignMetrics(req.params.id);
      res.json(metrics);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch campaign metrics" });
    }
  });

  // AI-powered ad copy generation
  app.post("/api/ai/generate-copy", async (req, res) => {
    try {
      const adCopyRequest: AdCopyRequest = req.body;
      const generatedCopy = await generateAdCopy(adCopyRequest);
      res.json(generatedCopy);
    } catch (error) {
      console.error("Error generating ad copy:", error);
      if (error instanceof Error && error.message.includes("API key not configured")) {
        return res.status(400).json({ 
          message: "OpenAI API key not configured. Please add OPENAI_API_KEY to your environment variables." 
        });
      }
      res.status(500).json({ message: "Failed to generate ad copy" });
    }
  });

  // AI-powered ad copy optimization
  app.post("/api/ai/optimize-copy", async (req, res) => {
    try {
      const { originalCopy, platform, objective, performanceData } = req.body;
      const optimizedResult = await optimizeAdCopy(originalCopy, platform, objective, performanceData);
      res.json(optimizedResult);
    } catch (error) {
      console.error("Error optimizing ad copy:", error);
      if (error instanceof Error && error.message.includes("API key not configured")) {
        return res.status(400).json({ 
          message: "OpenAI API key not configured. Please add OPENAI_API_KEY to your environment variables." 
        });
      }
      res.status(500).json({ message: "Failed to optimize ad copy" });
    }
  });

  // Payment processing routes
  app.post("/api/campaigns/:id/payment", async (req, res) => {
    try {
      const campaignId = req.params.id;
      const campaign = await storage.getCampaign(campaignId);
      
      if (!campaign) {
        return res.status(404).json({ message: "Campaign not found" });
      }

      if (campaign.paymentStatus === "paid") {
        return res.status(400).json({ message: "Campaign already paid" });
      }

      // Calculate total campaign cost (daily budget * duration)
      const totalAmount = parseFloat(campaign.dailyBudget) * campaign.duration;
      
      // Create payment intent with Stripe
      const paymentIntent = await stripe.paymentIntents.create({
        amount: Math.round(totalAmount * 100), // Convert to cents
        currency: "usd",
        metadata: {
          campaignId: campaign.id,
          campaignName: campaign.name,
        },
      });

      // Store payment record
      await storage.createPayment({
        campaignId: campaign.id,
        userId: campaign.userId,
        amount: totalAmount.toString(),
        currency: "usd",
        status: "pending",
        stripePaymentIntentId: paymentIntent.id,
        stripeClientSecret: paymentIntent.client_secret,
      });

      // Update campaign with payment intent ID
      await storage.updateCampaign(campaign.id, {
        stripePaymentIntentId: paymentIntent.id,
      });

      res.json({ 
        clientSecret: paymentIntent.client_secret,
        amount: totalAmount,
        campaignName: campaign.name
      });
    } catch (error: any) {
      console.error("Payment creation error:", error);
      res.status(500).json({ 
        message: "Failed to create payment intent",
        error: error.message 
      });
    }
  });

  // Confirm payment and activate campaign
  app.post("/api/campaigns/:id/confirm-payment", async (req, res) => {
    try {
      const campaignId = req.params.id;
      const { paymentIntentId } = req.body;

      // Retrieve payment intent from Stripe
      const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
      
      if (paymentIntent.status === "succeeded") {
        // Update campaign status
        await storage.updateCampaign(campaignId, {
          paymentStatus: "paid",
          status: "active",
        });

        // Update payment record
        await storage.updatePaymentByStripeId(paymentIntentId, {
          status: "succeeded",
          paymentMethod: paymentIntent.payment_method ? 
            `${paymentIntent.payment_method}` : "card",
        });

        res.json({ 
          success: true, 
          message: "Campaign funded and activated successfully" 
        });
      } else {
        await storage.updateCampaign(campaignId, {
          paymentStatus: "failed",
        });

        await storage.updatePaymentByStripeId(paymentIntentId, {
          status: "failed",
        });

        res.status(400).json({ 
          success: false, 
          message: "Payment failed" 
        });
      }
    } catch (error: any) {
      console.error("Payment confirmation error:", error);
      res.status(500).json({ 
        message: "Failed to confirm payment",
        error: error.message 
      });
    }
  });

  // Get campaign payment status
  app.get("/api/campaigns/:id/payment-status", async (req, res) => {
    try {
      const campaignId = req.params.id;
      const campaign = await storage.getCampaign(campaignId);
      
      if (!campaign) {
        return res.status(404).json({ message: "Campaign not found" });
      }

      const payments = await storage.getPaymentsByCampaign(campaignId);
      
      res.json({
        paymentStatus: campaign.paymentStatus,
        payments: payments,
        totalAmount: parseFloat(campaign.dailyBudget) * campaign.duration,
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch payment status" });
    }
  });

  // Campaign Optimization Endpoints

  // Analyze campaign performance and get optimization recommendations
  app.get("/api/campaigns/:id/analyze", async (req, res) => {
    try {
      const campaignId = req.params.id;
      const optimizationParams = req.query.params ? JSON.parse(req.query.params as string) : undefined;
      
      const analysis = await analyzeCampaignPerformance(campaignId, optimizationParams);
      res.json(analysis);
    } catch (error) {
      console.error("Error analyzing campaign:", error);
      if (error instanceof Error) {
        return res.status(error.message.includes("not found") ? 404 : 500).json({ 
          message: error.message 
        });
      }
      res.status(500).json({ message: "Failed to analyze campaign" });
    }
  });

  // Apply optimization recommendations
  app.post("/api/campaigns/:id/optimize", async (req, res) => {
    try {
      const campaignId = req.params.id;
      const { recommendations, autoApplyOnly = true } = req.body;
      
      if (!recommendations || !Array.isArray(recommendations)) {
        return res.status(400).json({ message: "Recommendations array is required" });
      }
      
      const result = await applyOptimizationRecommendations(
        campaignId, 
        recommendations, 
        autoApplyOnly
      );
      
      res.json(result);
    } catch (error) {
      console.error("Error applying optimizations:", error);
      if (error instanceof Error) {
        return res.status(error.message.includes("not found") ? 404 : 500).json({ 
          message: error.message 
        });
      }
      res.status(500).json({ message: "Failed to apply optimizations" });
    }
  });

  // Get all scheduled optimizations for a campaign
  app.get("/api/campaigns/:id/scheduled-optimizations", async (req, res) => {
    try {
      const campaignId = req.params.id;
      
      // Verify campaign exists
      const campaign = await storage.getCampaign(campaignId);
      if (!campaign) {
        return res.status(404).json({ message: "Campaign not found" });
      }
      
      const scheduledOptimizations = getScheduledOptimizationsByCampaign(campaignId);
      res.json(scheduledOptimizations);
    } catch (error) {
      console.error("Error fetching scheduled optimizations:", error);
      res.status(500).json({ message: "Failed to fetch scheduled optimizations" });
    }
  });

  // Get a specific scheduled optimization
  app.get("/api/scheduled-optimizations/:id", async (req, res) => {
    try {
      const scheduledOptimization = getScheduledOptimization(req.params.id);
      
      if (!scheduledOptimization) {
        return res.status(404).json({ message: "Scheduled optimization not found" });
      }
      
      res.json(scheduledOptimization);
    } catch (error) {
      console.error("Error fetching scheduled optimization:", error);
      res.status(500).json({ message: "Failed to fetch scheduled optimization" });
    }
  });

  // Schedule a new optimization
  app.post("/api/campaigns/:id/scheduled-optimizations", async (req, res) => {
    try {
      const campaignId = req.params.id;
      const { type = 'general', frequency = 'daily', parameters = {} } = req.body;
      
      // Verify campaign exists
      const campaign = await storage.getCampaign(campaignId);
      if (!campaign) {
        return res.status(404).json({ message: "Campaign not found" });
      }
      
      const scheduledOptimization = scheduleOptimization(campaignId, type, frequency, parameters);
      
      res.status(201).json(scheduledOptimization);
    } catch (error) {
      console.error("Error scheduling optimization:", error);
      res.status(500).json({ message: "Failed to schedule optimization" });
    }
  });

  // Update a scheduled optimization
  app.put("/api/scheduled-optimizations/:id", async (req, res) => {
    try {
      const scheduledOptimizationId = req.params.id;
      const updates = req.body;
      
      const updatedSchedule = updateScheduledOptimization(scheduledOptimizationId, updates);
      
      if (!updatedSchedule) {
        return res.status(404).json({ message: "Scheduled optimization not found" });
      }
      
      res.json(updatedSchedule);
    } catch (error) {
      console.error("Error updating scheduled optimization:", error);
      res.status(500).json({ message: "Failed to update scheduled optimization" });
    }
  });

  // Delete a scheduled optimization
  app.delete("/api/scheduled-optimizations/:id", async (req, res) => {
    try {
      const scheduledOptimizationId = req.params.id;
      const deleted = deleteScheduledOptimization(scheduledOptimizationId);
      
      if (!deleted) {
        return res.status(404).json({ message: "Scheduled optimization not found" });
      }
      
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting scheduled optimization:", error);
      res.status(500).json({ message: "Failed to delete scheduled optimization" });
    }
  });

  // Pause a scheduled optimization
  app.post("/api/scheduled-optimizations/:id/pause", async (req, res) => {
    try {
      const scheduledOptimizationId = req.params.id;
      const paused = pauseScheduledOptimization(scheduledOptimizationId);
      
      if (!paused) {
        return res.status(404).json({ message: "Scheduled optimization not found" });
      }
      
      res.json(paused);
    } catch (error) {
      console.error("Error pausing scheduled optimization:", error);
      res.status(500).json({ message: "Failed to pause scheduled optimization" });
    }
  });

  // Resume a scheduled optimization
  app.post("/api/scheduled-optimizations/:id/resume", async (req, res) => {
    try {
      const scheduledOptimizationId = req.params.id;
      const resumed = resumeScheduledOptimization(scheduledOptimizationId);
      
      if (!resumed) {
        return res.status(404).json({ message: "Scheduled optimization not found" });
      }
      
      res.json(resumed);
    } catch (error) {
      console.error("Error resuming scheduled optimization:", error);
      res.status(500).json({ message: "Failed to resume scheduled optimization" });
    }
  });

  // Run a scheduled optimization immediately
  app.post("/api/scheduled-optimizations/:id/run-now", async (req, res) => {
    try {
      const scheduledOptimizationId = req.params.id;
      const result = await runScheduledOptimizationNow(scheduledOptimizationId);
      
      if (!result) {
        return res.status(404).json({ message: "Scheduled optimization not found" });
      }
      
      res.json({
        success: true,
        message: "Optimization executed successfully",
        result
      });
    } catch (error) {
      console.error("Error running scheduled optimization:", error);
      res.status(500).json({ message: "Failed to run scheduled optimization" });
    }
  });

  // A/B Testing Endpoints

  // Get all A/B tests for a campaign
  app.get("/api/campaigns/:id/ab-tests", async (req, res) => {
    try {
      const campaignId = req.params.id;
      
      // Verify campaign exists
      const campaign = await storage.getCampaign(campaignId);
      if (!campaign) {
        return res.status(404).json({ message: "Campaign not found" });
      }
      
      const tests = getABTestsByCampaign(campaignId);
      res.json(tests);
    } catch (error) {
      console.error("Error fetching A/B tests:", error);
      res.status(500).json({ message: "Failed to fetch A/B tests" });
    }
  });

  // Get a specific A/B test
  app.get("/api/ab-tests/:id", async (req, res) => {
    try {
      const testId = req.params.id;
      const test = getABTest(testId);
      
      if (!test) {
        return res.status(404).json({ message: "A/B test not found" });
      }
      
      res.json(test);
    } catch (error) {
      console.error("Error fetching A/B test:", error);
      res.status(500).json({ message: "Failed to fetch A/B test" });
    }
  });

  // Create a new A/B test
  app.post("/api/campaigns/:id/ab-tests", async (req, res) => {
    try {
      const campaignId = req.params.id;
      const { name, variants, trafficAllocation, confidenceLevel, primaryMetric } = req.body;
      
      if (!name || !variants || !Array.isArray(variants) || variants.length < 2) {
        return res.status(400).json({ 
          message: "Invalid test configuration. Name and at least 2 variants are required." 
        });
      }
      
      const test = await createABTest(campaignId, {
        name,
        variants,
        trafficAllocation: trafficAllocation || 50, // Default to 50% of traffic
        confidenceLevel: confidenceLevel || 0.95, // Default to 95% confidence
        primaryMetric: primaryMetric || 'ctr', // Default to CTR
      });
      
      res.status(201).json(test);
    } catch (error) {
      console.error("Error creating A/B test:", error);
      if (error instanceof Error) {
        return res.status(error.message.includes("not found") ? 404 : 400).json({ 
          message: error.message 
        });
      }
      res.status(500).json({ message: "Failed to create A/B test" });
    }
  });

  // Start an A/B test
  app.post("/api/ab-tests/:id/start", async (req, res) => {
    try {
      const testId = req.params.id;
      const test = startABTest(testId);
      
      if (!test) {
        return res.status(400).json({ 
          message: "Could not start test. Test may not exist or is not in draft status." 
        });
      }
      
      res.json(test);
    } catch (error) {
      console.error("Error starting A/B test:", error);
      res.status(500).json({ message: "Failed to start A/B test" });
    }
  });

  // Stop an A/B test
  app.post("/api/ab-tests/:id/stop", async (req, res) => {
    try {
      const testId = req.params.id;
      const test = stopABTest(testId);
      
      if (!test) {
        return res.status(400).json({ 
          message: "Could not stop test. Test may not exist or is not running." 
        });
      }
      
      res.json(test);
    } catch (error) {
      console.error("Error stopping A/B test:", error);
      res.status(500).json({ message: "Failed to stop A/B test" });
    }
  });

  // Analyze an A/B test
  app.get("/api/ab-tests/:id/analyze", async (req, res) => {
    try {
      const testId = req.params.id;
      const analysis = analyzeABTest(testId);
      res.json(analysis);
    } catch (error) {
      console.error("Error analyzing A/B test:", error);
      if (error instanceof Error) {
        return res.status(error.message.includes("not found") ? 404 : 400).json({ 
          message: error.message 
        });
      }
      res.status(500).json({ message: "Failed to analyze A/B test" });
    }
  });

  // Complete an A/B test and apply the winner
  app.post("/api/ab-tests/:id/complete", async (req, res) => {
    try {
      const testId = req.params.id;
      const { applyWinner = true } = req.body;
      
      const test = await completeABTest(testId, applyWinner);
      
      if (!test) {
        return res.status(400).json({ 
          message: "Could not complete test. Test may not exist or is not running." 
        });
      }
      
      res.json({
        success: true,
        test,
        message: `A/B test completed successfully${applyWinner && test.winningVariantId ? ' and winning variant applied' : ''}.`
      });
    } catch (error) {
      console.error("Error completing A/B test:", error);
      if (error instanceof Error) {
        return res.status(400).json({ message: error.message });
      }
      res.status(500).json({ message: "Failed to complete A/B test" });
    }
  });

  // Delete an A/B test
  app.delete("/api/ab-tests/:id", async (req, res) => {
    try {
      const testId = req.params.id;
      const deleted = deleteABTest(testId);
      
      if (!deleted) {
        return res.status(404).json({ message: "A/B test not found" });
      }
      
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting A/B test:", error);
      res.status(500).json({ message: "Failed to delete A/B test" });
    }
  });

  // Record metrics for A/B test variants
  
  // Record impression
  app.post("/api/ab-tests/:id/variants/:variantId/impression", async (req, res) => {
    try {
      const { id: testId, variantId } = req.params;
      const recorded = recordImpression(testId, variantId);
      
      if (!recorded) {
        return res.status(400).json({ 
          message: "Could not record impression. Test or variant may not exist or test is not running." 
        });
      }
      
      res.json({ success: true });
    } catch (error) {
      console.error("Error recording impression:", error);
      res.status(500).json({ message: "Failed to record impression" });
    }
  });

  // Record click
  app.post("/api/ab-tests/:id/variants/:variantId/click", async (req, res) => {
    try {
      const { id: testId, variantId } = req.params;
      const recorded = recordClick(testId, variantId);
      
      if (!recorded) {
        return res.status(400).json({ 
          message: "Could not record click. Test or variant may not exist or test is not running." 
        });
      }
      
      res.json({ success: true });
    } catch (error) {
      console.error("Error recording click:", error);
      res.status(500).json({ message: "Failed to record click" });
    }
  });

  // Record conversion
  app.post("/api/ab-tests/:id/variants/:variantId/conversion", async (req, res) => {
    try {
      const { id: testId, variantId } = req.params;
      const { value = 0 } = req.body;
      
      const recorded = recordConversion(testId, variantId, value);
      
      if (!recorded) {
        return res.status(400).json({ 
          message: "Could not record conversion. Test or variant may not exist or test is not running." 
        });
      }
      
      res.json({ success: true });
    } catch (error) {
      console.error("Error recording conversion:", error);
      res.status(500).json({ message: "Failed to record conversion" });
    }
  });

  // Record cost
  app.post("/api/ab-tests/:id/variants/:variantId/cost", async (req, res) => {
    try {
      const { id: testId, variantId } = req.params;
      const { cost } = req.body;
      
      if (typeof cost !== 'number' || cost < 0) {
        return res.status(400).json({ message: "Valid cost value is required" });
      }
      
      const recorded = recordCost(testId, variantId, cost);
      
      if (!recorded) {
        return res.status(400).json({ 
          message: "Could not record cost. Test or variant may not exist or test is not running." 
        });
      }
      
      res.json({ success: true });
    } catch (error) {
      console.error("Error recording cost:", error);
      res.status(500).json({ message: "Failed to record cost" });
    }
  });

  // Audience Optimization - Get audience segments
  app.get("/api/audience-segments", async (req, res) => {
    try {
      const segments = getAllAudienceSegments();
      res.json(segments);
    } catch (error) {
      console.error("Error fetching audience segments:", error);
      res.status(500).json({ message: "Failed to fetch audience segments" });
    }
  });

  // Audience Optimization - Get a specific audience segment
  app.get("/api/audience-segments/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const segment = getAudienceSegment(id);
      
      if (!segment) {
        return res.status(404).json({ message: "Audience segment not found" });
      }
      
      res.json(segment);
    } catch (error) {
      console.error("Error fetching audience segment:", error);
      res.status(500).json({ message: "Failed to fetch audience segment" });
    }
  });

  // Audience Optimization - Create a new audience segment
  app.post("/api/audience-segments", async (req, res) => {
    try {
      const segmentData = req.body;
      const segment = createAudienceSegment(segmentData);
      res.status(201).json(segment);
    } catch (error) {
      console.error("Error creating audience segment:", error);
      res.status(500).json({ message: "Failed to create audience segment" });
    }
  });

  // Audience Optimization - Update an audience segment
  app.put("/api/audience-segments/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const updates = req.body;
      
      const updatedSegment = updateAudienceSegment(id, updates);
      
      if (!updatedSegment) {
        return res.status(404).json({ message: "Audience segment not found" });
      }
      
      res.json(updatedSegment);
    } catch (error) {
      console.error("Error updating audience segment:", error);
      res.status(500).json({ message: "Failed to update audience segment" });
    }
  });

  // Audience Optimization - Delete an audience segment
  app.delete("/api/audience-segments/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const success = deleteAudienceSegment(id);
      
      if (!success) {
        return res.status(404).json({ message: "Audience segment not found" });
      }
      
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting audience segment:", error);
      res.status(500).json({ message: "Failed to delete audience segment" });
    }
  });

  // Audience Optimization - Analyze audience performance for a campaign
  app.get("/api/campaigns/:id/audience-analysis", async (req, res) => {
    try {
      const { id } = req.params;
      const insights = await analyzeAudiencePerformance(id);
      res.json(insights);
    } catch (error) {
      console.error("Error analyzing audience performance:", error);
      res.status(500).json({ message: "Failed to analyze audience performance" });
    }
  });

  // Audience Optimization - Generate audience recommendations for a campaign
  app.get("/api/campaigns/:id/audience-recommendations", async (req, res) => {
    try {
      const { id } = req.params;
      const recommendations = await generateAudienceRecommendations(id);
      res.json(recommendations);
    } catch (error) {
      console.error("Error generating audience recommendations:", error);
      res.status(500).json({ message: "Failed to generate audience recommendations" });
    }
  });

  // Audience Optimization - Apply audience recommendations to a campaign
  app.post("/api/campaigns/:id/audience-targeting", async (req, res) => {
    try {
      const { id } = req.params;
      const { targeting } = req.body;
      
      const updatedCampaign = await applyAudienceRecommendations(id, targeting);
      res.json(updatedCampaign);
    } catch (error) {
      console.error("Error applying audience recommendations:", error);
      res.status(500).json({ message: "Failed to apply audience recommendations" });
    }
  });

  // Budget Optimization - Analyze budget allocation for a campaign
  app.get("/api/campaigns/:id/budget-analysis", async (req, res) => {
    try {
      const { id } = req.params;
      const params = req.query as unknown as BudgetOptimizationParameters;
      
      const recommendation = await analyzeBudgetAllocation(id, params);
      res.json(recommendation);
    } catch (error) {
      console.error("Error analyzing budget allocation:", error);
      res.status(500).json({ message: "Failed to analyze budget allocation" });
    }
  });

  // Budget Optimization - Get budget recommendations history
  app.get("/api/campaigns/:id/budget-recommendations", async (req, res) => {
    try {
      const { id } = req.params;
      const recommendations = getBudgetRecommendationsHistory(id);
      res.json(recommendations);
    } catch (error) {
      console.error("Error fetching budget recommendations:", error);
      res.status(500).json({ message: "Failed to fetch budget recommendations" });
    }
  });

  // Budget Optimization - Apply budget recommendation
  app.post("/api/campaigns/:id/budget", async (req, res) => {
    try {
      const { id } = req.params;
      const { dailyBudget } = req.body;
      
      if (typeof dailyBudget !== "number" || dailyBudget <= 0) {
        return res.status(400).json({ message: "Invalid daily budget" });
      }
      
      const updatedCampaign = await applyBudgetRecommendation(id, dailyBudget);
      res.json(updatedCampaign);
    } catch (error) {
      console.error("Error applying budget recommendation:", error);
      res.status(500).json({ message: "Failed to apply budget recommendation" });
    }
  });

  // Budget Optimization - Analyze platform budget distribution
  app.get("/api/campaigns/:id/platform-budget-distribution", async (req, res) => {
    try {
      const { id } = req.params;
      const distribution = await analyzePlatformBudgetDistribution(id);
      res.json(distribution);
    } catch (error) {
      console.error("Error analyzing platform budget distribution:", error);
      res.status(500).json({ message: "Failed to analyze platform budget distribution" });
    }
  });

  // Bid Optimization - Get all bid strategies
  app.get("/api/bid-strategies", async (req, res) => {
    try {
      const strategies = getAllBidStrategies();
      res.json(strategies);
    } catch (error) {
      console.error("Error fetching bid strategies:", error);
      res.status(500).json({ message: "Failed to fetch bid strategies" });
    }
  });

  // Bid Optimization - Get a specific bid strategy
  app.get("/api/bid-strategies/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const strategy = getBidStrategy(id);
      
      if (!strategy) {
        return res.status(404).json({ message: "Bid strategy not found" });
      }
      
      res.json(strategy);
    } catch (error) {
      console.error("Error fetching bid strategy:", error);
      res.status(500).json({ message: "Failed to fetch bid strategy" });
    }
  });

  // Bid Optimization - Create a new bid strategy
  app.post("/api/bid-strategies", async (req, res) => {
    try {
      const strategyData = req.body;
      const strategy = createBidStrategy(strategyData);
      res.status(201).json(strategy);
    } catch (error) {
      console.error("Error creating bid strategy:", error);
      res.status(500).json({ message: "Failed to create bid strategy" });
    }
  });

  // Bid Optimization - Update a bid strategy
  app.put("/api/bid-strategies/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const updates = req.body;
      
      const updatedStrategy = updateBidStrategy(id, updates);
      
      if (!updatedStrategy) {
        return res.status(404).json({ message: "Bid strategy not found" });
      }
      
      res.json(updatedStrategy);
    } catch (error) {
      console.error("Error updating bid strategy:", error);
      res.status(500).json({ message: "Failed to update bid strategy" });
    }
  });

  // Bid Optimization - Delete a bid strategy
  app.delete("/api/bid-strategies/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const success = deleteBidStrategy(id);
      
      if (!success) {
        return res.status(404).json({ message: "Bid strategy not found" });
      }
      
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting bid strategy:", error);
      res.status(500).json({ message: "Failed to delete bid strategy" });
    }
  });

  // Bid Optimization - Create bid adjustments for a strategy
  app.post("/api/bid-strategies/:id/adjustments", async (req, res) => {
    try {
      const { id } = req.params;
      const adjustments = req.body;
      
      const updatedStrategy = createBidAdjustments(id, adjustments);
      
      if (!updatedStrategy) {
        return res.status(404).json({ message: "Bid strategy not found" });
      }
      
      res.json(updatedStrategy);
    } catch (error) {
      console.error("Error creating bid adjustments:", error);
      res.status(500).json({ message: "Failed to create bid adjustments" });
    }
  });

  // Bid Optimization - Analyze bidding for a campaign
  app.get("/api/campaigns/:id/bid-analysis", async (req, res) => {
    try {
      const { id } = req.params;
      const params = req.query as unknown as BidOptimizationParameters;
      
      const recommendation = await analyzeBidding(id, params);
      res.json(recommendation);
    } catch (error) {
      console.error("Error analyzing bidding:", error);
      res.status(500).json({ message: "Failed to analyze bidding" });
    }
  });

  // Bid Optimization - Get bid recommendations history
  app.get("/api/campaigns/:id/bid-recommendations", async (req, res) => {
    try {
      const { id } = req.params;
      const recommendations = getBidRecommendationsHistory(id);
      res.json(recommendations);
    } catch (error) {
      console.error("Error fetching bid recommendations:", error);
      res.status(500).json({ message: "Failed to fetch bid recommendations" });
    }
  });

  // Bid Optimization - Apply bid recommendation
  app.post("/api/campaigns/:id/bid", async (req, res) => {
    try {
      const { id } = req.params;
      const { bid } = req.body;
      
      if (typeof bid !== "number" || bid <= 0) {
        return res.status(400).json({ message: "Invalid bid amount" });
      }
      
      const updatedCampaign = await applyBidRecommendation(id, bid);
      res.json(updatedCampaign);
    } catch (error) {
      console.error("Error applying bid recommendation:", error);
      res.status(500).json({ message: "Failed to apply bid recommendation" });
    }
  });

  
  const httpServer = createServer(app);
  return httpServer;
}
