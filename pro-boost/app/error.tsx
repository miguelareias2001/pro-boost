"use client"

/**
 * Route-level error boundary. Catches errors thrown during render of any route
 * segment under app/ (but not root-layout/server crashes — those need
 * global-error.tsx). Reuses the branded fallback markup from the ErrorBoundary
 * component so recovery looks consistent.
 */
import { useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { AlertCircle } from "lucide-react"

export default function Error({
	error,
	reset,
}: {
	error: Error & { digest?: string }
	reset: () => void
}) {
	useEffect(() => {
		console.error("[route-error]", error)
	}, [error])

	return (
		<div className="min-h-screen bg-background py-8 flex items-center justify-center">
			<div className="container mx-auto px-4 max-w-2xl">
				<Card className="bg-red-50/50 dark:bg-red-900/20 border-red-200 dark:border-red-800">
					<CardHeader>
						<CardTitle className="flex items-center gap-2 text-red-700 dark:text-red-300">
							<AlertCircle className="h-6 w-6" />
							Something went wrong
						</CardTitle>
					</CardHeader>
					<CardContent className="space-y-4">
						<p className="text-red-600 dark:text-red-400">
							We encountered an unexpected error while loading this page. Please try again.
						</p>
						{error.digest && (
							<p className="text-xs text-muted-foreground">Reference: {error.digest}</p>
						)}
						<div className="flex gap-4">
							<Button onClick={reset}>Try again</Button>
							<Button variant="outline" onClick={() => (window.location.href = "/")}>
								Back to home
							</Button>
						</div>
					</CardContent>
				</Card>
			</div>
		</div>
	)
}
