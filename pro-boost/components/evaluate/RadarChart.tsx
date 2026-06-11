"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart"
import { Radar, RadarChart as RechartsRadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer, Legend } from "recharts"
import type { EnhancedEvaluateResumeResponse } from "@/lib/types"

interface RadarChartProps {
  response: EnhancedEvaluateResumeResponse
}

// Ideal/benchmark scores for each criterion (matches 12-criteria engine)
const idealScores: Record<string, number> = {
  keyword_alignment: 9,
  skills_evidence: 8,
  quantification_metrics: 8,
  ats_parsing: 9,
  format_readability: 9,
  achievement_language: 8,
  role_relevance: 9,
  professional_brand: 8,
  education_credentials: 9,
  ai_literacy: 7,
  consistency_detail: 10,
  brevity_impact: 9,
}

// Short labels for the chart (matches 12-criteria engine)
const shortLabels: Record<string, string> = {
  keyword_alignment: "Keywords",
  skills_evidence: "Skills",
  quantification_metrics: "Metrics",
  ats_parsing: "ATS",
  format_readability: "Format",
  achievement_language: "Achievements",
  role_relevance: "Relevance",
  professional_brand: "Branding",
  education_credentials: "Education",
  ai_literacy: "AI Skills",
  consistency_detail: "Detail",
  brevity_impact: "Brevity",
}

const chartConfig = {
  score: {
    label: "Your Score",
    color: "hsl(var(--primary))",
  },
  ideal: {
    label: "Ideal Score",
    color: "hsl(var(--muted-foreground))",
  },
}

export function RadarChart({ response }: RadarChartProps) {
  // Transform criteria data into chart format
  const data = response.criteria.map((criterion) => ({
    criterion: shortLabels[criterion.id] || criterion.label,
    score: criterion.score,
    ideal: idealScores[criterion.id] || 8,
    fullMark: 10,
  }))

  return (
    <Card>
      <CardHeader>
        <CardTitle>Performance Overview</CardTitle>
        <p className="text-sm text-muted-foreground">
          Visual breakdown of your resume across all evaluation criteria
        </p>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-[400px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <RechartsRadarChart data={data}>
              <PolarGrid />
              <PolarAngleAxis dataKey="criterion" className="text-xs" />
              <PolarRadiusAxis
                angle={90}
                domain={[0, 10]}
                tick={{ fill: "hsl(var(--muted-foreground))" }}
              />
              <Radar
                name="Your Score"
                dataKey="score"
                stroke="hsl(var(--primary))"
                fill="hsl(var(--primary))"
                fillOpacity={0.4}
              />
              <Radar
                name="Ideal Score"
                dataKey="ideal"
                stroke="hsl(var(--muted-foreground) / 0.5)"
                fill="hsl(var(--muted-foreground) / 0.1)"
                fillOpacity={0.2}
                strokeDasharray="4 4"
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Legend />
            </RechartsRadarChart>
          </ResponsiveContainer>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}
