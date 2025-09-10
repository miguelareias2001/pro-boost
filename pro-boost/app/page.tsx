"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { FileText, CreditCard, Mail, Package, Sparkles } from "lucide-react"
import { ThemeToggle } from "@/components/theme-toggle"
import type { DocumentType, DocumentOption } from "@/lib/types"

const documentOptions: DocumentOption[] = [
	{
		id: "resume",
		title: "Resume",
		description: "Generate professional versions in PDF format",
		price: 5,
		icon: FileText,
		features: ["ATS-friendly formatting", "Professional layouts", "Customizable sections"],
		format: "pdf",
	},
	{
		id: "business-card",
		title: "Business Card",
		description: "Generate stylish versions in HTML format",
		price: 2,
		icon: CreditCard,
		features: ["Modern designs", "Contact optimization", "Print-ready formats"],
		format: "html",
	},
	{
		id: "email-signature",
		title: "Email Signature",
		description: "Generate professional versions in HTML format",
		price: 2,
		icon: Mail,
		features: ["Email client compatible", "Professional branding", "Social media links"],
		format: "html",
	},
]

export default function HomePage() {
	const [selectedTypes, setSelectedTypes] = useState<DocumentType[]>([])
	const router = useRouter()

	const handleTypeToggle = (type: DocumentType) => {
		setSelectedTypes((prev) => (prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]))
	}

	"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { FileText, CreditCard, Mail, Package, Sparkles } from "lucide-react"
import { ThemeToggle } from "@/components/theme-toggle"
import type { DocumentType, DocumentOption } from "@/lib/types"

const documentOptions: DocumentOption[] = [
	{
		id: "resume",
		title: "Resume",
		description: "Generate professional versions in PDF format",
		price: 5,
		icon: FileText,
		features: ["ATS-friendly formatting", "Professional layouts", "Customizable sections"],
		format: "pdf",
	},
	{
		id: "business-card",
		title: "Business Card",
		description: "Generate stylish versions in HTML format",
		price: 2,
		icon: CreditCard,
		features: ["Modern designs", "Contact optimization", "Print-ready formats"],
		format: "html",
	},
	{
		id: "email-signature",
		title: "Email Signature",
		description: "Generate professional versions in HTML format",
		price: 2,
		icon: Mail,
		features: ["Email client compatible", "Professional branding", "Social media links"],
		format: "html",
	},
]

export default function HomePage() {
	const { t } = useTranslation('common');
	const [selectedTypes, setSelectedTypes] = useState<DocumentType[]>([])
	const router = useRouter()

	const handleTypeToggle = (type: DocumentType) => {
		setSelectedTypes((prev) => (prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]))
	}

	const calculateTotal = () => {
		if (selectedTypes.length === 3) return 7 // Complete bundle
		return selectedTypes.reduce((total, type) => {
			const option = documentOptions.find((opt) => opt.id === type)
			return total + (option?.price || 0)
		}, 0)
	}

	const handleContinue = () => {
		if (selectedTypes.length === 0) return

		const params = new URLSearchParams()
		selectedTypes.forEach((type) => params.append("types", type))
		router.push(`/form?${params.toString()}`)
	}

	return (
		<div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
			<div className="absolute top-4 right-4">
				<ThemeToggle />
			</div>

			<div className="container mx-auto px-4 py-16">
				<div className="text-center mb-16">
					<div className="flex justify-center mb-6">
						<div className="bg-gradient-to-r from-blue-600 to-purple-600 p-3 rounded-full">
							<Sparkles className="h-8 w-8 text-white" />
						</div>
					</div>
					<h1 className="text-5xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent mb-6">
						{t('title')}
					</h1>
					<p className="text-xl text-gray-600 dark:text-gray-300 max-w-3xl mx-auto leading-relaxed">
						{t('description')}
					</p>
					<div className="mt-6 flex items-center justify-center gap-3">
						<Button variant="outline" onClick={() => router.push("/evaluate")}>Try Resume Evaluator</Button>
					</div>
				</div>

				<div className="max-w-6xl mx-auto">
					<div className="grid lg:grid-cols-3 gap-8 mb-12">
						{documentOptions.map((option) => {
							const Icon = option.icon
							const isSelected = selectedTypes.includes(option.id)

							return (
								<Card
									key={option.id}
									className={`cursor-pointer transition-all duration-300 hover:shadow-xl hover:-translate-y-1 ${
										isSelected
											? "ring-2 ring-blue-500 bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 shadow-lg"
											: "hover:shadow-lg"
									}`}
									onClick={() => handleTypeToggle(option.id)}
								>
									<CardHeader className="text-center pb-4">
										<div className="flex justify-center mb-4">
											<div
												className={`p-4 rounded-full ${isSelected ? "bg-blue-100 dark:bg-blue-900/30" : "bg-gray-100 dark:bg-gray-800"}`}
											>
												<Icon
													className={`h-8 w-8 ${isSelected ? "text-blue-600" : "text-gray-600 dark:text-gray-400"}`}
												/>
											</div>
										</div>
										<CardTitle className="flex items-center justify-center gap-3 text-xl">
											<Checkbox checked={isSelected} onChange={() => {}} />
											{option.title}
										</CardTitle>
										<CardDescription className="text-base">{option.description}</CardDescription>
									</CardHeader>
									<CardContent className="space-y-4">
										<div className="text-center">
											<div className="text-3xl font-bold text-green-600 mb-2">€{option.price}</div>
											<div className="text-sm text-gray-500">AI-generated per style</div>
										</div>
										<div className="space-y-2">
											{option.features.map((feature, index) => (
												<div key={index} className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
													<div className="w-1.5 h-1.5 bg-blue-500 rounded-full"></div>
													{feature}
												</div>
											))}
										</div>
									</CardContent>
								</Card>
							)
						})}
					</div>

					{selectedTypes.length === 3 && (
						<Card className="mb-8 bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 border-green-200 dark:border-green-800">
							<CardHeader className="text-center">
								<div className="flex justify-center mb-3">
									<div className="bg-green-100 dark:bg-green-900/30 p-3 rounded-full">
										<Package className="h-6 w-6 text-green-600" />
									</div>
								</div>
								<CardTitle className="text-green-700 dark:text-green-300 text-xl">Complete Bundle - Save €2!</CardTitle>
								<CardDescription className="text-green-600 dark:text-green-400">
									Get all three document types for just €7 (instead of €9)
								</CardDescription>
							</CardHeader>
						</Card>
					)}

					{selectedTypes.length > 0 && (
						<Card className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm shadow-xl">
							<CardHeader>
								<CardTitle className="text-xl">Order Summary</CardTitle>
							</CardHeader>
							<CardContent className="space-y-6">
								<div className="space-y-3">
									{selectedTypes.map((type) => {
										const option = documentOptions.find((opt) => opt.id === type)
										const Icon = option?.icon || FileText
										return (
											<div key={type} className="flex items-center justify-between py-2">
												<div className="flex items-center gap-3">
													<Icon className="h-5 w-5 text-gray-600" />
													<span className="font-medium">{option?.title}</span>
													<span className="text-sm text-gray-500">(Per selected style)</span>
												</div>
												<span className="font-semibold">€{option?.price}</span>
											</div>
										)
									})}
									{selectedTypes.length === 3 && (
										<div className="flex items-center justify-between py-2 text-green-600 font-semibold border-t pt-3">
											<span>Bundle Discount</span>
											<span>-€2</span>
										</div>
									)}
								</div>

								<div className="border-t pt-4">
									<div className="flex justify-between items-center mb-6">
										<span className="text-xl font-bold">Total:</span>
										<span className="text-2xl font-bold text-blue-600">€{calculateTotal()}</span>
									</div>

									<Button onClick={handleContinue} className="w-full" size="lg">
										Continue to Form →
									</Button>
								</div>
							</CardContent>
						</Card>
					)}

					{selectedTypes.length === 0 && (
						<div className="text-center py-12">
							<div className="text-gray-400 mb-4">
								<FileText className="h-16 w-16 mx-auto mb-4 opacity-50" />
							</div>
							<p className="text-gray-500 dark:text-gray-400 text-lg">
								Select one or more document types to get started
							</p>
						</div>
					)}
				</div>
			</div>
		</div>
	)
}


	const handleContinue = () => {
		if (selectedTypes.length === 0) return

		const params = new URLSearchParams()
		selectedTypes.forEach((type) => params.append("types", type))
		router.push(`/form?${params.toString()}`)
	}

	return (
		<div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
			<div className="absolute top-4 right-4">
				<ThemeToggle />
			</div>

			<div className="container mx-auto px-4 py-16">
				<div className="text-center mb-16">
					<div className="flex justify-center mb-6">
						<div className="bg-gradient-to-r from-blue-600 to-purple-600 p-3 rounded-full">
							<Sparkles className="h-8 w-8 text-white" />
						</div>
					</div>
					<h1 className="text-5xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent mb-6">
						AI Document Generator
					</h1>
					<p className="text-xl text-gray-600 dark:text-gray-300 max-w-3xl mx-auto leading-relaxed">
						Create professional resumes, business cards, and email signatures with the power of artificial intelligence.
						Choose your documents, customize your style, and get one optimized version per style.
					</p>
					<div className="mt-6 flex items-center justify-center gap-3">
						<Button variant="outline" onClick={() => router.push("/evaluate")}>Try Resume Evaluator</Button>
					</div>
				</div>

				<div className="max-w-6xl mx-auto">
					<div className="grid lg:grid-cols-3 gap-8 mb-12">
						{documentOptions.map((option) => {
							const Icon = option.icon
							const isSelected = selectedTypes.includes(option.id)

							return (
								<Card
									key={option.id}
									className={`cursor-pointer transition-all duration-300 hover:shadow-xl hover:-translate-y-1 ${
										isSelected
											? "ring-2 ring-blue-500 bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 shadow-lg"
											: "hover:shadow-lg"
									}`}
									onClick={() => handleTypeToggle(option.id)}
								>
									<CardHeader className="text-center pb-4">
										<div className="flex justify-center mb-4">
											<div
												className={`p-4 rounded-full ${isSelected ? "bg-blue-100 dark:bg-blue-900/30" : "bg-gray-100 dark:bg-gray-800"}`}
											>
												<Icon
													className={`h-8 w-8 ${isSelected ? "text-blue-600" : "text-gray-600 dark:text-gray-400"}`}
												/>
											</div>
										</div>
										<CardTitle className="flex items-center justify-center gap-3 text-xl">
											<Checkbox checked={isSelected} onChange={() => {}} />
											{option.title}
										</CardTitle>
										<CardDescription className="text-base">{option.description}</CardDescription>
									</CardHeader>
									<CardContent className="space-y-4">
										<div className="text-center">
											<div className="text-3xl font-bold text-green-600 mb-2">${option.price}</div>
											<div className="text-sm text-gray-500">AI-generated per style</div>
										</div>
										<div className="space-y-2">
											{option.features.map((feature, index) => (
												<div key={index} className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
													<div className="w-1.5 h-1.5 bg-blue-500 rounded-full"></div>
													{feature}
												</div>
											))}
										</div>
									</CardContent>
								</Card>
							)
						})}
					</div>

					{selectedTypes.length === 3 && (
						<Card className="mb-8 bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 border-green-200 dark:border-green-800">
							<CardHeader className="text-center">
								<div className="flex justify-center mb-3">
									<div className="bg-green-100 dark:bg-green-900/30 p-3 rounded-full">
										<Package className="h-6 w-6 text-green-600" />
									</div>
								</div>
								<CardTitle className="text-green-700 dark:text-green-300 text-xl">Complete Bundle - Save $2!</CardTitle>
								<CardDescription className="text-green-600 dark:text-green-400">
									Get all three document types for just $7 (instead of $9)
								</CardDescription>
							</CardHeader>
						</Card>
					)}

					{selectedTypes.length > 0 && (
						<Card className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm shadow-xl">
							<CardHeader>
								<CardTitle className="text-xl">Order Summary</CardTitle>
							</CardHeader>
							<CardContent className="space-y-6">
								<div className="space-y-3">
									{selectedTypes.map((type) => {
										const option = documentOptions.find((opt) => opt.id === type)
										const Icon = option?.icon || FileText
										return (
											<div key={type} className="flex items-center justify-between py-2">
												<div className="flex items-center gap-3">
													<Icon className="h-5 w-5 text-gray-600" />
													<span className="font-medium">{option?.title}</span>
													<span className="text-sm text-gray-500">(Per selected style)</span>
												</div>
												<span className="font-semibold">${option?.price}</span>
											</div>
										)
									})}
									{selectedTypes.length === 3 && (
										<div className="flex items-center justify-between py-2 text-green-600 font-semibold border-t pt-3">
											<span>Bundle Discount</span>
											<span>-$2</span>
										</div>
									)}
								</div>

								<div className="border-t pt-4">
									<div className="flex justify-between items-center mb-6">
										<span className="text-xl font-bold">Total:</span>
										<span className="text-2xl font-bold text-blue-600">${calculateTotal()}</span>
									</div>

									<Button onClick={handleContinue} className="w-full" size="lg">
										Continue to Form →
									</Button>
								</div>
							</CardContent>
						</Card>
					)}

					{selectedTypes.length === 0 && (
						<div className="text-center py-12">
							<div className="text-gray-400 mb-4">
								<FileText className="h-16 w-16 mx-auto mb-4 opacity-50" />
							</div>
							<p className="text-gray-500 dark:text-gray-400 text-lg">
								Select one or more document types to get started
							</p>
						</div>
					)}
				</div>
			</div>
		</div>
	)
}
