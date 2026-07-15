"use client"

/**
 * Global error boundary — the ONLY boundary that catches errors thrown by the
 * root layout itself or during server rendering. Must include its own <html>
 * and <body> tags because it replaces the root layout when it activates.
 * Styles live in one <style> tag (no CSS imports — Tailwind isn't loaded here).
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
			<body>
				<style>{`
					body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #f9fafb; color: #111827; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 2rem; }
					.card { max-width: 32rem; width: 100%; }
					.box { background: #fff; border: 1px solid #fecaca; border-radius: 0.75rem; padding: 1.5rem; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
					.title { display: flex; align-items: center; gap: 0.5rem; color: #b91c1c; font-weight: 600; font-size: 1.125rem; margin-bottom: 1rem; }
					.msg { color: #991b1b; margin-bottom: 1rem; }
					.ref { font-size: 0.75rem; color: #6b7280; margin-bottom: 1rem; }
					.actions { display: flex; gap: 1rem; }
					.btn { background: #7c3aed; color: #fff; border: none; border-radius: 0.375rem; padding: 0.5rem 1rem; font-weight: 500; cursor: pointer; }
					.link { color: #7c3aed; text-decoration: underline; align-self: center; }
				`}</style>
				<div className="card">
					<div className="box">
						<div className="title">
							<AlertCircle style={{ width: "1.5rem", height: "1.5rem" }} />
							Application error
						</div>
						<p className="msg">
							The application hit an unexpected error. Please try again. If the problem
							persists, refresh the page or return shortly.
						</p>
						{error.digest && <p className="ref">Reference: {error.digest}</p>}
						<div className="actions">
							<button onClick={reset} className="btn">
								Try again
							</button>
							<Link href="/" className="link">
								Back to home
							</Link>
						</div>
					</div>
				</div>
			</body>
		</html>
	)
}
