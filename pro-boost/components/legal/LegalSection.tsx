import React from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

interface LegalSectionProps {
  title: string
  children: React.ReactNode
  id?: string
}

export function LegalSection({ title, children, id }: LegalSectionProps) {
  return (
    <Card id={id} className="border bg-card text-card-foreground shadow-sm">
      <CardHeader>
        <CardTitle className="text-xl">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm leading-relaxed">
        {children}
      </CardContent>
    </Card>
  )
}
