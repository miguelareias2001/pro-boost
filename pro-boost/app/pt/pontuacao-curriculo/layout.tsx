import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Pontuação de Currículo — Como o Pro Boost avalia o seu currículo (12 critérios)",
  description:
    "O Pro Boost pontua o seu currículo em 12 critérios ponderados: alinhamento de palavras-chave, compatibilidade ATS, conquistas quantificadas, evidência de competências e muito mais. Obtenha uma pontuação IA instantânea e uma versão otimizada para ATS.",
  alternates: { canonical: "/pt/pontuacao-curriculo" },
  openGraph: {
    title: "Pontuação de Currículo — 12 critérios, pontuação IA instantânea",
    description:
      "12 critérios ponderados, pontuação IA instantânea, reescrita otimizada para ATS. Alojado na UE, em conformidade com o RGPD.",
    locale: "pt_PT",
    url: "/pt/pontuacao-curriculo",
  },
}

export default function PontuacaoCurriculoLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
