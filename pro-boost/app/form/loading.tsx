export default function Loading() {
	return (
		<div className="min-h-screen bg-background py-8">
			<div className="container mx-auto px-4 max-w-4xl">
				<div className="mb-8 animate-pulse">
					<div className="h-8 w-64 bg-muted rounded mb-2" />
					<div className="h-4 w-96 bg-muted rounded" />
				</div>
				<div className="space-y-6">
					{[0, 1, 2, 3].map((i) => (
						<div key={i} className="rounded-xl border bg-card p-6 animate-pulse">
							<div className="h-5 w-40 bg-muted rounded mb-4" />
							<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
								<div className="h-10 bg-muted rounded" />
								<div className="h-10 bg-muted rounded" />
							</div>
						</div>
					))}
				</div>
			</div>
		</div>
	)
}
