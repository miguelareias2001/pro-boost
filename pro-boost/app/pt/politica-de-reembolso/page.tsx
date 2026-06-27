import { NextPage } from "next"
import Link from "next/link"
import { LegalPageLayout } from "@/components/legal/LegalPageLayout"
import { LegalSection } from "@/components/legal/LegalSection"
import { LegalAlert } from "@/components/legal/LegalAlert"
import { CONTACT, PRICING, LEGAL_DATES } from "@/lib/legal-constants"

const PoliticaDeReembolsoPage: NextPage = () => {
  return (
    <LegalPageLayout
      title="Política de Reembolso"
      description="A nossa política de reembolsos, créditos e chargebacks"
      lastUpdated={LEGAL_DATES.lastUpdated}
      navLinks={[
        { href: "/pt/politica-de-privacidade", label: "Política de Privacidade" },
        { href: "/pt/termos", label: "Termos" },
        { href: "/cookies", label: "Cookies" },
        { href: "/imprint", label: "Impressum" },
        { href: "/refund", label: "Refund Policy (EN)" },
      ]}
    >
      {/* Secção 1: Visão geral */}
      <LegalSection title="1. Visão geral">
        <p>
          Devido à natureza dos documentos digitais gerados por IA, os reembolsos não estão
          geralmente disponíveis após a geração do currículo, exceto nos casos de: falha técnica da
          nossa parte que impeça a entrega do documento; cobrança duplicada pelo mesmo serviço; ou
          outras circunstâncias excecionais a nosso critério. Os créditos não são reembolsáveis uma
          vez consumidos, no âmbito da compra de um pacote de créditos.
        </p>
        <p className="text-muted-foreground mt-2">
          Esta Política de Reembolso aplica-se a todas as compras efetuadas através do Pro Boost e é
          distinta do seu{" "}
          <Link
            href="/withdrawal"
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            Direito de Livro-Arrependimento
          </Link>
          .
        </p>
      </LegalSection>

      {/* Secção 2: Não reembolsável */}
      <LegalSection title="2. Itens não reembolsáveis">
        <p className="mb-4">Os seguintes itens não são elegíveis para reembolso:</p>
        <ul className="list-disc pl-5 space-y-1 mb-4">
          <li>
            <strong>Créditos consumidos</strong> — Assim que um crédito é utilizado para avaliar ou
            gerar um currículo, o serviço de IA foi prestado e o crédito não é reembolsável.
          </li>
          <li>
            <strong>Documentos gerados</strong> — Assim que a geração por IA está concluída e o
            documento lhe foi entregue, o conteúdo digital foi consumido e não é reembolsável.
          </li>
        </ul>
      </LegalSection>

      {/* Secção 3: Reembolsáveis */}
      <LegalSection title="3. Situações reembolsáveis">
        <p className="mb-4">Consideraremos pedidos de reembolso nas seguintes situações:</p>
        <ul className="list-disc pl-5 space-y-1 mb-4">
          <li>
            <strong>Falha técnica da nossa parte</strong> — Se um problema técnico nos impedir de
            prestar o serviço (p.ex., a avaliação ou geração falha devido a erro do nosso sistema),
            tem direito a reembolso integral ou a um crédito de substituição.
          </li>
          <li>
            <strong>Cobranças duplicadas</strong> — Se for cobrado mais do que uma vez pela mesma
            compra devido a erro de processamento, a cobrança duplicada será reembolsada integralmente.
          </li>
          <li>
            <strong>Circunstâncias excecionais</strong> — Avaliamos casos excecionais individualmente.
          </li>
        </ul>
      </LegalSection>

      {/* Secção 4: Como pedir */}
      <LegalSection title="4. Como pedir um reembolso">
        <p className="mb-4">Para pedir um reembolso, envie um email para:</p>
        <p className="mb-4">
          <strong>Email:</strong>{" "}
          <a
            href={`mailto:${CONTACT.email}`}
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            {CONTACT.email}
          </a>
        </p>
        <p className="mb-2">Inclua no pedido:</p>
        <ul className="list-disc pl-5 space-y-1 mb-4">
          <li>Assunto: <strong>&quot;Pedido de Reembolso&quot;</strong></li>
          <li>Nome completo e email utilizados na compra</li>
          <li>O ID do pagamento (consta no email de confirmação da Stripe)</li>
          <li>O motivo do pedido de reembolso</li>
          <li>Data da compra</li>
        </ul>
        <p className="text-muted-foreground">
          Pedidos incompletos podem atrasar o processamento.
        </p>
      </LegalSection>

      {/* Secção 5: Prazos */}
      <LegalSection title="5. Prazos de processamento">
        <p>
          Accionamos a receção do pedido em <strong>2 dias úteis</strong> e procuramos concluir a
          análise em <strong>7 a 14 dias úteis</strong>. Se aprovado, o reembolso é processado em até{" "}
          <strong>14 dias</strong> pelo mesmo método de pagamento. Para pacotes parcialmente consumidos,
          podemos oferecer reembolso parcial da parcela não utilizada, a nosso critério.
        </p>
      </LegalSection>

      {/* Secção 6: Livro-arrependimento */}
      <LegalSection title="6. Direito de Livro-Arrependimento">
        <p>
          O seu direito legal de livre-arrependimento (Diretiva 2011/UE/83) é distinto desta Política
          de Reembolso. Consulte os detalhes, incluindo a exceção para conteúdo digital e o formulário
          modelo, na página do{" "}
          <Link
            href="/withdrawal"
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            Direito de Livro-Arrependimento
          </Link>
          .
        </p>
      </LegalSection>

      <LegalAlert variant="info" title="Sobre este documento">
        Este documento é redigido de boa fé e reflete a orientação atual portuguesa e europeia em
        matéria de consumo, proteção de dados e regulação da IA (incluindo CNPD, CEPD e Gabinete de IA
        da UE). Não constitui aconselhamento jurídico. Atualizamo-lo à medida que a legislação evolui.
        Se considerar que algo está incorreto, contacte info@pro-boost.pt.
      </LegalAlert>
    </LegalPageLayout>
  )
}

export default PoliticaDeReembolsoPage
