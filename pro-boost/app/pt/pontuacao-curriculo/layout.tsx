import type { Metadata } from "next"
import { CRITERIA_COUNT } from "@/lib/workflow/shared-templates"

export const metadata: Metadata = {
  title: `Pontuação de Currículo — Como o Pro Boost avalia o seu currículo (${CRITERIA_COUNT} critérios)`,
  description:
    `O Pro Boost pontua o seu currículo em ${CRITERIA_COUNT} critérios ponderados: alinhamento de palavras-chave, compatibilidade ATS, conquistas quantificadas, evidência de competências e muito mais. Obtenha uma pontuação IA instantânea e uma versão otimizada para ATS.`,
  alternates: { canonical: "/pt/pontuacao-curriculo" },
  openGraph: {
    title: `Pontuação de Currículo — ${CRITERIA_COUNT} critérios, pontuação IA instantânea`,
    description:
      `${CRITERIA_COUNT} critérios ponderados, pontuação IA instantânea, reescrita otimizada para ATS. Alojado na UE, em conformidade com o RGPD.`,
    locale: "pt_PT",
    url: "/pt/pontuacao-curriculo",
  },
}

export default function PontuacaoCurriculoLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
