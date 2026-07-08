"use client"

/**
 * Global error boundary — the ONLY boundary that catches errors thrown by the
 * root layout itself or during server rendering. Must include its own <html>
 * and <body> tags because it replaces the root layout when it activates.
 */
import { useEffect } from "react"
import Link from "next/link"
import { AlertCircle } from "lucide-react"

export default function GlobalError({
	error,
	reset,
}: {
	error: Error & { digest?: string }
	reset: () => void
}) {
	useEffect(() => {
		console.error("[global-error]", error)
	}, [error])

	return (
		<html lang="en">
			<body
				style={{
					margin: 0,
					fontFamily: "system-ui, -apple-system, sans-serif",
					background: "#f9fafb",
					color: "#111827",
					minHeight: "100vh",
					display: "flex",
					alignItems: "center",
					justifyContent: "center",
					padding: "2rem",
				}}
			>
				<div style={{ maxWidth: "32rem", width: "100%" }}>
					<div
						style={{
							background: "#fff",
							border: "1px solid #fecaca",
							borderRadius: "0.75rem",
							padding: "1.5rem",
							boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
						}}
					>
						<div
							style={{
								display: "flex",
								alignItems: "center",
								gap: "0.5rem",
								color: "#b91c1c",
								fontWeight: 600,
								fontSize: "1.125rem",
								marginBottom: "1rem",
							}}
						>
							<AlertCircle style={{ width: "1.5rem", height: "1.5rem" }} />
							Application error
						</div>
						<p style={{ color: "#991b1b", marginBottom: "1rem" }}>
							The application hit an unexpected error. Please try again. If the problem
							persists, refresh the page or return shortly.
						</p>
						{error.digest && (
							<p style={{ fontSize: "0.75rem", color: "#6b7280", marginBottom: "1rem" }}>
								Reference: {error.digest}
							</p>
						)}
						<div style={{ display: "flex", gap: "1rem" }}>
							<button
								onClick={reset}
								style={{
									background: "#7c3aed",
									color: "#fff",
									border: "none",
									borderRadius: "0.375rem",
									padding: "0.5rem 1rem",
									fontWeight: 500,
									cursor: "pointer",
								}}
							>
								Try again
							</button>
							<Link
								href="/"
								style={{
									color: "#7c3aed",
									textDecoration: "underline",
									alignSelf: "center",
								}}
							>
								Back to home
							</Link>
						</div>
					</div>
				</div>
			</body>
		</html>
	)
}
