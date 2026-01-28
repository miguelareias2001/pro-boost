"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart"
import { Radar, RadarChart as RechartsRadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer, Legend } from "recharts"
import type { EnhancedEvaluateResumeResponse } from "@/lib/types"

interface RadarChartProps {
  response: EnhancedEvaluateResumeResponse
}

// Ideal/benchmark scores for each criterion
const idealScores: Record<string, number> = {
  format_readability: 9,
  structure_sections: 9,
  achievement_impact: 8,
  quantification_metrics: 8,
  skills_relevance: 9,
  tailoring: 8,
  ats_optimization: 9,
  clarity_conciseness: 9,
  consistency_grammar: 10,
  professional_brand: 8,
}

// Short labels for the chart
const shortLabels: Record<string, string> = {
  format_readability: "Format",
  structure_sections: "Structure",
  achievement_impact: "Achievements",
  quantification_metrics: "Metrics",
  skills_relevance: "Skills",
  tailoring: "Tailoring",
  ats_optimization: "ATS",
  clarity_conciseness: "Clarity",
  consistency_grammar: "Grammar",
  professional_brand: "Branding",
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
