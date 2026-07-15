"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { PricingGrid } from "@/components/pricing-grid"
import {
	Accordion,
	AccordionItem,
	AccordionTrigger,
	AccordionContent,
} from "@/components/ui/accordion"
import {
	Sparkles,
	ArrowRight,
	Upload,
	Brain,
	Download,
	RotateCcw,
} from "lucide-react"
import { CreditRecovery } from "@/components/credit-recovery"
import { AiTransparencyNotice } from "@/components/legal/ai-transparency-notice"
import { QuickCheck } from "@/components/quick-check"
import { CRITERIA_COUNT } from "@/lib/workflow/shared-templates"
import { CREDIT_PACKS } from "@/lib/pricing"
import { useState, useMemo } from "react"
import { SITE_URL } from "@/lib/site-url"

// FAQ em português — fonte única para a página PT.
const FAQ_ITEMS = [
	{
		question: "Como funciona o Pro Boost?",
		answer:
			`Carregue o seu currículo e a nossa IA analisa-o em ${CRITERIA_COUNT} critérios, incluindo compatibilidade ATS, impacto e relevância de competências. Recebe pontuações detalhadas e uma versão melhorada do seu currículo.`,
	},
	{
		question: "O que inclui um crédito?",
		answer:
			"Cada crédito oferece um ciclo completo de avaliação: uma análise de currículo com IA e pontuação detalhada, mais uma versão melhorada pronta a descarregar.",
	},
	{
		question: "Os meus dados estão seguros?",
		answer:
			"Sim. O seu currículo é processado de forma segura e não armazenado permanentemente. Utilizamos encriptação padrão da indústria e seguimos as diretrizes do RGPD.",
	},
	{
		question: "Quanto tempo demora a avaliação?",
		answer:
			"A maioria das avaliações conclui-se em 30-60 segundos. A geração do currículo melhorada demora normalmente mais 30-60 segundos.",
	},
	{
		question: "Posso utilizar o Pro Boost para documentos que não sejam currículos?",
		answer:
			"Atualmente, o Pro Boost é especializado apenas na otimização de currículos. Esta abordagem focada permite-nos oferecer a análise e melhorias de maior qualidade.",
	},
	{
		question: "Que formatos são suportados?",
		answer:
			"Pode colar o texto do seu currículo diretamente ou carregar um ficheiro PDF. O currículo melhorado pode ser descarregado como PDF formatado.",
	},
] as const

export default function HomePagePT() {
	const [showRecovery, setShowRecovery] = useState(false)

	// JSON-LD: FAQ + Product/Offers, preços ligados a CREDIT_PACKS para não divergir.
	const jsonLdHtml = useMemo(() => JSON.stringify({
		"@context": "https://schema.org",
		"@graph": [
			{
				"@type": "WebSite",
				"name": "Pro Boost",
				"url": SITE_URL,
			},
			{
				"@type": "FAQPage",
				mainEntity: FAQ_ITEMS.map((item) => ({
					"@type": "Question",
					name: item.question,
					acceptedAnswer: { "@type": "Answer", text: item.answer },
				})),
			},
			{
				"@type": "Product",
				name: "Pro Boost — Avaliação e Melhoramento de Currículo com IA",
				description: `Pontuação de currículo com IA em ${CRITERIA_COUNT} critérios mais uma reescrita otimizada para ATS. Alojado na UE, conforme o RGPD.`,
				offers: Object.values(CREDIT_PACKS).map((pack) => ({
					"@type": "Offer",
					name: `${pack.label} (${pack.credits} crédito${pack.credits !== 1 ? "s" : ""})`,
					price: pack.price.toFixed(2),
					priceCurrency: "EUR",
					url: `${SITE_URL}/pricing`,
				})),
			},
		],
	}), [])

	return (
		<main className="min-h-screen">
			<script
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: jsonLdHtml }}
			/>
			{/* ---------------------------------------------------------------- */}
			{/* Hero                                                             */}
			{/* ---------------------------------------------------------------- */}
			<section
				id="hero"
				className="animate-fadeIn bg-gradient-to-br from-background via-primary/5 to-background py-20 md:py-32"
			>
				<div className="container mx-auto px-4 text-center">
					<span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary">
						<Sparkles className="h-4 w-4" />
						Otimização de Currículos com IA
					</span>
					<AiTransparencyNotice variant="badge" className="mt-2" />

					<h1 className="mx-auto mt-6 max-w-3xl text-4xl font-extrabold tracking-tight md:text-6xl font-display">
						Consiga o{" "}
						<span className="bg-gradient-to-r from-primary to-purple-600 bg-clip-text text-transparent">
							Emprego dos Sonhos
						</span>
						<br />
						Com um Currículo Perfeito
					</h1>

					<p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground md:text-xl">
						Avalie o seu currículo em {CRITERIA_COUNT} critérios com IA e receba uma
						versão melhorada pronta a enviar.
					</p>

					<div className="mt-10 flex flex-wrap items-center justify-center gap-4">
						<Button size="lg" asChild>
							<Link href="/evaluate">
								Otimize o seu Currículo
								<ArrowRight className="ml-2 h-4 w-4" />
							</Link>
						</Button>
						<Button size="lg" variant="outline" asChild>
							<Link href="#quick-check">Experimente a Avaliação Gratuita</Link>
						</Button>
					</div>

					<p className="mt-8 flex flex-wrap items-center justify-center gap-6 text-sm text-muted-foreground">
						<span>✓ Sem subscrição</span>
						<span>✓ Resultados em minutos</span>
						<span>✓ Pague por avaliação</span>
					</p>
				</div>
			</section>

			{/* ---------------------------------------------------------------- */}
			{/* Avaliação Gratuita (gerador de leads)                            */}
			{/* ---------------------------------------------------------------- */}
			<section id="quick-check" className="bg-background py-20 md:py-24">
				<div className="container mx-auto px-4 max-w-2xl">
					<h2 className="text-center text-3xl font-bold font-display md:text-4xl">
						Veja a pontuação do seu currículo — grátis
					</h2>
					<p className="mt-3 text-center text-muted-foreground">
						Verificação instantânea, sem registo, sem cartão. Depois decida se quer o
						relatório completo de IA.
					</p>
					<div className="mt-10">
						<QuickCheck />
					</div>
				</div>
			</section>

			{/* ---------------------------------------------------------------- */}
			{/* Como Funciona                                                    */}
			{/* ---------------------------------------------------------------- */}
			<section id="how-it-works" className="bg-muted/30 py-20 md:py-24">
				<div className="container mx-auto px-4">
					<h2 className="text-center text-3xl font-bold font-display md:text-4xl">
						Como Funciona
					</h2>
					<p className="mt-3 text-center text-muted-foreground">
						Três passos simples para um currículo melhor
					</p>

					<div className="relative mx-auto mt-12 grid max-w-4xl gap-8 md:grid-cols-3">
						<div className="absolute left-1/3 right-1/3 top-6 hidden border-t-2 border-dashed border-border md:block" />

						<StepCard
							icon={<Upload className="h-6 w-6" />}
							title="Carregue o seu Currículo"
							description="Cole o texto do seu currículo ou carregue um PDF. Adicione a descrição da vaga para uma otimização direcionada."
						/>
						<StepCard
							icon={<Brain className="h-6 w-6" />}
							title="Pontuação e Análise por IA"
							description={`A nossa IA avalia o seu currículo em ${CRITERIA_COUNT} critérios chave com feedback e pontuações detalhadas.`}
						/>
						<StepCard
							icon={<Download className="h-6 w-6" />}
							title="Receba o seu Currículo Melhorado"
							description="Receba uma versão otimizada do seu currículo com sugestões práticas para conseguir mais entrevistas."
						/>
					</div>

					<div className="mt-10 text-center">
						<Link
							href="/pt/pontuacao-curriculo"
							className="inline-flex items-center gap-1.5 text-sm font-medium text-purple-600 dark:text-purple-400 hover:underline"
						>
							Quer saber exatamente como pontuamos? Veja os {CRITERIA_COUNT} critérios explicados
							<ArrowRight className="h-4 w-4" />
						</Link>
					</div>
				</div>
			</section>

			{/* ---------------------------------------------------------------- */}
			{/* Preços                                                           */}
			{/* ---------------------------------------------------------------- */}
			<section id="pricing" className="bg-muted/30 py-20 md:py-24">
				<div className="container mx-auto px-4">
					<h2 className="text-center text-3xl font-bold font-display md:text-4xl">
						Preços Simples e Transparentes
					</h2>
					<p className="mt-3 text-center text-muted-foreground">
						Pague por avaliação. Sem subscrições, sem taxas ocultas.
					</p>

					<div className="mt-12">
						<PricingGrid showTitle={false} />
					</div>

					<div className="mx-auto mt-8 max-w-md text-center">
						<Button
							variant="ghost"
							size="sm"
							onClick={() => setShowRecovery((prev) => !prev)}
							className="text-muted-foreground"
						>
							<RotateCcw className="mr-2 h-4 w-4" />
							{showRecovery ? "Ocultar recuperação" : "Perdeu os seus créditos?"}
						</Button>
						{showRecovery && (
							<div className="mt-4">
								<CreditRecovery />
							</div>
						)}
					</div>
				</div>
			</section>

			{/* ---------------------------------------------------------------- */}
			{/* FAQ                                                              */}
			{/* ---------------------------------------------------------------- */}
			<section id="faq" className="bg-background py-20">
				<div className="container mx-auto px-4">
					<h2 className="text-center text-3xl font-bold font-display">
						Perguntas Frequentes
					</h2>

					<div className="mx-auto mt-10 max-w-2xl">
						<Accordion type="single" collapsible>
							{FAQ_ITEMS.map((item, index) => (
								<AccordionItem key={index} value={`faq-${index}`}>
									<AccordionTrigger>{item.question}</AccordionTrigger>
									<AccordionContent className="text-muted-foreground">
										{item.answer}
									</AccordionContent>
								</AccordionItem>
							))}
						</Accordion>
					</div>
				</div>
			</section>

			{/* ---------------------------------------------------------------- */}
			{/* CTA Final                                                        */}
			{/* ---------------------------------------------------------------- */}
			<section
				id="cta"
				className="bg-gradient-to-r from-primary to-purple-600 py-16"
			>
				<div className="container mx-auto px-4 text-center">
					<h2 className="text-3xl font-bold text-white font-display md:text-4xl">
						Pronto para Melhorar o seu Currículo?
					</h2>
					<p className="mt-3 text-white/80">
						Inicie a otimização profissional do seu currículo hoje
					</p>
					<div className="mt-8">
						<Button size="lg" variant="secondary" asChild>
							<Link href="/pricing">
								Começar
								<ArrowRight className="ml-2 h-4 w-4" />
							</Link>
						</Button>
					</div>
				</div>
			</section>
		</main>
	)
}

function StepCard({
	icon,
	title,
	description,
}: {
	icon: React.ReactNode
	title: string
	description: string
}) {
	return (
		<div className="space-y-4 p-6 text-center">
			<div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
				{icon}
			</div>
			<h3 className="text-lg font-semibold">{title}</h3>
			<p className="text-sm text-muted-foreground">{description}</p>
		</div>
	)
}
