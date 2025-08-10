import React, { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sparkles, BarChart, Settings, Calendar } from "lucide-react";
import type { Campaign } from "@shared/schema";
import OptimizationScheduler from "../../components/OptimizationScheduler";

interface CampaignOptimizationTabProps {
  campaign: Campaign;
}

const CampaignOptimizationTab: React.FC<CampaignOptimizationTabProps> = ({ campaign }) => {
  const [activeTab, setActiveTab] = useState("recommendations");

  return (
    <Card className="border border-gray-200">
      <CardHeader className="border-b border-gray-100">
        <CardTitle className="flex items-center space-x-2">
          <Sparkles className="text-fb-blue" size={20} />
          <span>Campaign Optimization</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <Tabs 
          defaultValue="recommendations" 
          value={activeTab}
          onValueChange={setActiveTab}
          className="w-full"
        >
          <TabsList className="w-full border-b border-gray-100 rounded-none">
            <TabsTrigger value="recommendations" className="flex-1">
              <Sparkles className="mr-2" size={16} />
              Recommendations
            </TabsTrigger>
            <TabsTrigger value="performance" className="flex-1">
              <BarChart className="mr-2" size={16} />
              Performance
            </TabsTrigger>
            <TabsTrigger value="scheduler" className="flex-1">
              <Calendar className="mr-2" size={16} />
              Scheduler
            </TabsTrigger>
            <TabsTrigger value="settings" className="flex-1">
              <Settings className="mr-2" size={16} />
              Settings
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="recommendations" className="p-6 space-y-6">
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-text-dark">Optimization Recommendations</h3>
              <p className="text-gray-600">Based on your campaign performance, we recommend the following optimizations:</p>
              
              <div className="space-y-4">
                <RecommendationCard 
                  title="Increase bid for better ad placement"
                  description="Your current bid is lower than the competition. Increasing your bid by 15% could improve ad placement and visibility."
                  type="bidding"
                  impact="medium"
                />
                
                <RecommendationCard 
                  title="Refine audience targeting"
                  description="Adding 'Digital Marketing' as an interest could reach 30% more potential customers based on your current audience performance."
                  type="audience"
                  impact="high"
                />
                
                <RecommendationCard 
                  title="Optimize budget allocation"
                  description="Shifting 20% of your budget from weekends to weekdays could improve your overall ROI based on day-of-week performance."
                  type="budget"
                  impact="medium"
                />
              </div>
              
              <Button className="w-full mt-4">
                Apply All Recommendations
              </Button>
            </div>
          </TabsContent>
          
          <TabsContent value="performance" className="p-6 space-y-6">
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-text-dark">Performance Analysis</h3>
              <p className="text-gray-600">Detailed analysis of your campaign performance metrics:</p>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium">Click-Through Rate</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-end space-x-2">
                      <span className="text-2xl font-bold text-fb-blue">2.4%</span>
                      <span className="text-xs text-success">+0.3% vs. last week</span>
                    </div>
                    <div className="h-24 mt-2 bg-gray-100 rounded-md flex items-end">
                      {/* Placeholder for chart */}
                      <div className="flex-1 h-full flex items-end">
                        {[40, 60, 45, 70, 55, 65, 80].map((height, i) => (
                          <div 
                            key={i} 
                            className="flex-1 mx-0.5 bg-fb-blue rounded-t-sm" 
                            style={{ height: `${height}%` }}
                          />
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>
                
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium">Conversion Rate</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-end space-x-2">
                      <span className="text-2xl font-bold text-fb-blue">1.8%</span>
                      <span className="text-xs text-destructive">-0.2% vs. last week</span>
                    </div>
                    <div className="h-24 mt-2 bg-gray-100 rounded-md flex items-end">
                      {/* Placeholder for chart */}
                      <div className="flex-1 h-full flex items-end">
                        {[50, 65, 60, 45, 40, 35, 30].map((height, i) => (
                          <div 
                            key={i} 
                            className="flex-1 mx-0.5 bg-fb-blue rounded-t-sm" 
                            style={{ height: `${height}%` }}
                          />
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
              
              <Button variant="outline" className="w-full mt-4">
                View Detailed Analytics
              </Button>
            </div>
          </TabsContent>
          
          <TabsContent value="scheduler" className="p-0">
            <OptimizationScheduler />
          </TabsContent>
          
          <TabsContent value="settings" className="p-6 space-y-6">
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-text-dark">Optimization Settings</h3>
              <p className="text-gray-600">Configure how AdPilot optimizes your campaigns:</p>
              
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 border border-gray-200 rounded-lg">
                  <div>
                    <h4 className="font-medium">Automatic Optimizations</h4>
                    <p className="text-sm text-gray-600">Allow AdPilot to automatically apply optimizations</p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <select className="border border-gray-200 rounded-lg px-3 py-1 text-sm">
                      <option>Ask First</option>
                      <option>Auto-Apply Low Impact</option>
                      <option>Auto-Apply All</option>
                    </select>
                  </div>
                </div>
                
                <div className="flex items-center justify-between p-4 border border-gray-200 rounded-lg">
                  <div>
                    <h4 className="font-medium">Optimization Frequency</h4>
                    <p className="text-sm text-gray-600">How often AdPilot should analyze your campaign</p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <select className="border border-gray-200 rounded-lg px-3 py-1 text-sm">
                      <option>Daily</option>
                      <option>Weekly</option>
                      <option>Monthly</option>
                    </select>
                  </div>
                </div>
                
                <div className="flex items-center justify-between p-4 border border-gray-200 rounded-lg">
                  <div>
                    <h4 className="font-medium">Notification Preferences</h4>
                    <p className="text-sm text-gray-600">How you want to be notified about optimizations</p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <select className="border border-gray-200 rounded-lg px-3 py-1 text-sm">
                      <option>Email & Dashboard</option>
                      <option>Dashboard Only</option>
                      <option>Email Only</option>
                    </select>
                  </div>
                </div>
              </div>
              
              <Button className="w-full mt-4">
                Save Settings
              </Button>
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
};

interface RecommendationCardProps {
  title: string;
  description: string;
  type: 'audience' | 'budget' | 'bidding' | 'creative';
  impact: 'low' | 'medium' | 'high';
}

const RecommendationCard: React.FC<RecommendationCardProps> = ({ title, description, type, impact }) => {
  const getTypeColor = () => {
    switch (type) {
      case 'audience': return 'bg-purple-100 text-purple-800';
      case 'budget': return 'bg-green-100 text-green-800';
      case 'bidding': return 'bg-amber-100 text-amber-800';
      case 'creative': return 'bg-blue-100 text-blue-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };
  
  const getImpactColor = () => {
    switch (impact) {
      case 'high': return 'bg-success bg-opacity-10 text-success';
      case 'medium': return 'bg-amber-100 text-amber-800';
      case 'low': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };
  
  return (
    <div className="p-4 border border-gray-200 rounded-lg hover:border-fb-blue hover:shadow-sm transition-all">
      <div className="flex items-start justify-between">
        <div>
          <h4 className="font-medium text-text-dark">{title}</h4>
          <p className="text-sm text-gray-600 mt-1">{description}</p>
        </div>
        <div className="flex items-center space-x-2">
          <Badge className={getTypeColor()}>
            {type.charAt(0).toUpperCase() + type.slice(1)}
          </Badge>
          <Badge className={getImpactColor()}>
            {impact.charAt(0).toUpperCase() + impact.slice(1)} Impact
          </Badge>
        </div>
      </div>
      <div className="flex items-center justify-end space-x-2 mt-4">
        <Button variant="outline" size="sm">Ignore</Button>
        <Button size="sm">Apply</Button>
      </div>
    </div>
  );
};

export default CampaignOptimizationTab;