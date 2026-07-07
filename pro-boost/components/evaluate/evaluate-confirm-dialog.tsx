"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
	DialogDescription,
	DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Sparkles, AlertTriangle, ShieldCheck } from "lucide-react"

interface CreditBalanceData {
	total: number
	used: number
	remaining: number
}

interface EvaluateConfirmDialogProps {
	open: boolean
	onOpenChange: (open: boolean) => void
	onConfirm: () => void
	balance: CreditBalanceData | null
	/** Filename when uploaded, null when pasted */
	fileName: string | null
	/** Pasted resume text (empty when uploaded) */
	resumeText: string
	targetRole: string
	jobDescription: string
}

/**
 * Pre-consume confirmation shown before an evaluation burns a credit.
 *
 * Satisfies two day-1 legal/UX requirements at the moment of value:
 *  1. Trial pre-consume warning — a Trial pack is exactly 1 credit = 1 shot;
 *     a wrong upload / typo'd role / wrong JD is unrecoverable. We surface a
 *     strong amber warning so the highest-refund cohort double-checks first.
 *  2. Right-of-withdrawal consent (Art. 16(m) DPRCR) — for digital content
 *     delivered online the EU 14-day withdrawal right is lost ONLY if the
 *     consumer consents and explicitly acknowledges losing it before delivery.
 *     The required checkbox below captures that; the server logs it as audit
 *     and refuses to consume a credit without it.
 */
export function EvaluateConfirmDialog({
	open,
	onOpenChange,
	onConfirm,
	balance,
	fileName,
	resumeText,
	targetRole,
	jobDescription,
}: EvaluateConfirmDialogProps) {
	const [consented, setConsented] = useState(false)

	// Reset the checkbox each time the dialog opens (fresh consent per attempt)
	useEffect(() => {
		if (open) setConsented(false)
	}, [open])

	const isTrial = balance !== null && balance.total <= 1
	const wordCount = resumeText.trim() ? resumeText.trim().split(/\s+/).length : 0

	const resumeLabel = fileName
		? `Uploaded file: ${fileName}`
		: wordCount > 0
			? `Pasted resume (${wordCount} words)`
			: "No resume content"

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-w-lg">
				<DialogHeader>
					<DialogTitle className="flex items-center gap-2">
						<Sparkles className="h-5 w-5 text-purple-600" />
						Confirm your evaluation
					</DialogTitle>
					<DialogDescription>
						Please review the details below — this evaluation uses <strong>1 credit</strong> and
						cannot be undone.
					</DialogDescription>
				</DialogHeader>

				{/* Summary of what will be evaluated */}
				<div className="rounded-lg border bg-muted/30 p-4 space-y-2 text-sm">
					<div className="flex justify-between gap-3">
						<span className="text-muted-foreground shrink-0">Resume</span>
						<span className="font-medium text-right truncate">{resumeLabel}</span>
					</div>
					<div className="flex justify-between gap-3">
						<span className="text-muted-foreground shrink-0">Target role</span>
						<span className="font-medium text-right truncate">
							{targetRole.trim() || <span className="text-muted-foreground italic">Not specified</span>}
						</span>
					</div>
					<div className="flex justify-between gap-3">
						<span className="text-muted-foreground shrink-0">Job description</span>
						<span className="font-medium text-right">
							{jobDescription.trim() ? "Attached" : <span className="text-muted-foreground italic">None</span>}
						</span>
					</div>
					{balance && (
						<div className="flex justify-between gap-3 pt-2 border-t">
							<span className="text-muted-foreground shrink-0">Credit balance</span>
							<span className="font-medium">
								{balance.remaining} remaining
								<span className="text-muted-foreground font-normal"> · uses 1</span>
							</span>
						</div>
					)}
				</div>

				{/* Trial-specific warning */}
				{isTrial && (
					<Alert className="border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20">
						<AlertTriangle className="h-4 w-4 text-amber-600" />
						<AlertDescription className="text-amber-800 dark:text-amber-200">
							<strong>Trial = 1 evaluation, no redo.</strong> A wrong upload, typo&apos;d target role, or
							pasted job description cannot be undone — your single credit will be spent. Please
							double-check everything above before continuing.
						</AlertDescription>
					</Alert>
				)}

				{/* Withdrawal-right consent — legally required before delivery */}
				<label className="flex items-start gap-3 rounded-lg border border-border p-3 cursor-pointer hover:bg-muted/40 transition-colors">
					<input
						type="checkbox"
						checked={consented}
						onChange={(e) => setConsented(e.target.checked)}
						className="mt-0.5 h-4 w-4 rounded border-input accent-purple-600 shrink-0"
						aria-label="Consent to waive 14-day withdrawal right"
					/>
					<span className="text-sm text-muted-foreground">
						I understand Pro Boost delivers the AI evaluation and improved resume{" "}
						<strong className="text-foreground">immediately</strong>, so I consent to begin the service and
						acknowledge that I thereby{" "}
						<strong className="text-foreground">waive my 14-day right of withdrawal</strong> for this
						purchase.{" "}
						<Link
							href="/withdrawal"
							target="_blank"
							rel="noopener noreferrer"
							className="text-purple-600 dark:text-purple-400 underline hover:no-underline"
						>
							Read the withdrawal policy
						</Link>
						.
					</span>
				</label>

				<p className="text-xs text-muted-foreground flex items-center gap-1.5">
					<ShieldCheck className="h-3.5 w-3.5" />
					Your consent is recorded with this evaluation for our records.
				</p>

				<DialogFooter className="gap-2 sm:gap-2">
					<Button variant="outline" onClick={() => onOpenChange(false)}>
						Go back
					</Button>
					<Button onClick={onConfirm} disabled={!consented} className="gap-2">
						<Sparkles className="h-4 w-4" />
						Evaluate — use 1 credit
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	)
}
