"use client"

import { useState, useEffect, useCallback } from "react"
import Link from "next/link"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Card, CardContent } from "@/components/ui/card"
import { Target } from "lucide-react"
import type { CreditBalanceData } from "@/lib/types"
import { useLocale } from "@/hooks/use-locale"
import { hrefForLocale } from "@/lib/i18n/get-locale"

export function CreditBalance() {
	const { locale, t } = useLocale()
	const [balance, setBalance] = useState<CreditBalanceData | null>(null)
	const [loading, setLoading] = useState(true)

	const fetchBalance = useCallback(async () => {
		try {
			const res = await fetch("/api/credits/balance")

			if (!res.ok) {
				setBalance(null)
				return
			}

			const data = await res.json()
			setBalance(data)
		} catch {
			setBalance(null)
		} finally {
			setLoading(false)
		}
	}, [])

	useEffect(() => {
		fetchBalance()

		const handleBalanceChange = () => fetchBalance()
		window.addEventListener("credit:balance-changed", handleBalanceChange)
		return () => window.removeEventListener("credit:balance-changed", handleBalanceChange)
	}, [fetchBalance])

	if (loading) {
		return (
			<div className="flex items-center gap-1.5 text-sm text-gray-500">
				<Target className="h-4 w-4 animate-pulse" />
				<span>{t.credit.loading}</span>
			</div>
		)
	}

	if (!balance) return null

	const unit = balance.remaining !== 1 ? t.credit.creditPlural : t.credit.creditSingular

	return (
		<Popover>
			<PopoverTrigger asChild>
				<button aria-label={t.credit.viewBalance} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-r from-blue-100 to-purple-100 dark:from-blue-900/30 dark:to-purple-900/30 text-sm font-medium hover:shadow-md transition-shadow cursor-pointer border border-blue-200 dark:border-blue-800">
					<Target className="h-4 w-4 text-blue-600 dark:text-blue-400" />
					<span className="text-blue-700 dark:text-blue-300">{balance.remaining} {unit}</span>
				</button>
			</PopoverTrigger>
			<PopoverContent className="w-64" align="end">
				<Card className="border-0 shadow-none">
					<CardContent className="p-4 space-y-3">
						<h4 className="font-semibold text-sm">{t.credit.balance}</h4>
						<div className="space-y-2 text-sm">
							<div className="flex justify-between">
								<span className="text-gray-500">{t.credit.total}</span>
								<span className="font-medium">{balance.total}</span>
							</div>
							<div className="flex justify-between">
								<span className="text-gray-500">{t.credit.used}</span>
								<span className="font-medium">{balance.used}</span>
							</div>
							<div className="flex justify-between border-t pt-2">
								<span className="text-gray-500">{t.credit.remaining}</span>
								<span className="font-bold text-blue-600">{balance.remaining}</span>
							</div>
						</div>
						{balance.remaining === 0 && (
							<div className="pt-1 space-y-2">
								<p className="text-xs text-amber-600 dark:text-amber-400">
									{t.credit.none}
								</p>
								<Link
									href={hrefForLocale("/pricing", locale)}
									className="block text-center text-xs font-medium rounded-md bg-primary text-primary-foreground hover:bg-primary/90 px-3 py-2 transition-colors"
								>
									{t.credit.buyMore}
								</Link>
							</div>
						)}
					</CardContent>
				</Card>
			</PopoverContent>
		</Popover>
	)
}
