import { NextPage } from 'next'
import { LegalPageLayout } from "@/components/legal/LegalPageLayout"
import { LegalSection } from "@/components/legal/LegalSection"
import { LegalAlert } from "@/components/legal/LegalAlert"
import { Mail, FileText } from "lucide-react"
import { COMPANY, CONTACT, BUSINESS, AUTHORITIES, LEGAL_DATES, LIVRO_RECLAMACOES, PRICING, RAL } from "@/lib/legal-constants"

const ImprintPage: NextPage = () => {
  return (
    <LegalPageLayout
      title="Imprint / Legal Notice"
      description="Service provider information and legal details"
      lastUpdated={LEGAL_DATES.lastUpdated}
    >
      {/* Service Provider */}
      <LegalSection title="Prestador de Serviço / Service Provider">
        <p className="mb-4">
          <strong>Nome / Name:</strong> {COMPANY.fullName}<br/>
          <strong>Morada / Address:</strong> {CONTACT.address.street}<br/>
          {CONTACT.address.postalCode} {CONTACT.address.city}, {CONTACT.address.country}<br/>
          <strong>País / Country:</strong> {CONTACT.address.country}
        </p>
        <div className="flex items-center gap-2 text-muted-foreground">
          <Mail className="h-4 w-4" />
          <a href={`mailto:${CONTACT.email}`} className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
            {CONTACT.email}
          </a>
        </div>
        {CONTACT.phone && (
          <p className="mt-2 text-sm text-muted-foreground">
            <strong>Telefone / Phone:</strong> {CONTACT.phone}
          </p>
        )}
      </LegalSection>

      {/* Registration */}
      <LegalSection title="Registo / Registration">
        <p className="mb-2">
          <strong>NIF (Número de Identificação Fiscal):</strong> {COMPANY.nif}
        </p>
        {COMPANY.registration && (
          <p className="text-muted-foreground">
            <strong>Registo como Empresário em Nome Individual:</strong> {COMPANY.registration}
          </p>
        )}
      </LegalSection>

      {/* Activity */}
      <LegalSection title="Atividade / Activity">
        <p className="text-muted-foreground">
          {BUSINESS.activityPT}<br/>
          {BUSINESS.activityEN}
        </p>
      </LegalSection>

      {/* Dispute Resolution */}
      <LegalSection title="Resolução de Litígios / Dispute Resolution">
        <p className="mb-2">
          <strong>Plataforma de Resolução de Litígios Online da UE:</strong>{" "}
          <a href={AUTHORITIES.odr.url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
            {AUTHORITIES.odr.url}
          </a>
        </p>
        <p className="text-muted-foreground text-sm">
          Para resolução de litígios de consumo online, a Comissão Europeia disponibiliza uma plataforma de resolução online.
        </p>
      </LegalSection>

      {/* Data Protection */}
      <LegalSection title="Proteção de Dados / Data Protection">
        <p className="mb-2">
          <span>Para informações sobre o tratamento de dados pessoais, consulte a nossa{" "}</span>
          <a href="/privacy-policy" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
            Políticade Privacidade
          </a>
          <span>.</span>
        </p>
        <p className="text-muted-foreground text-sm">
          For information on personal data processing, please see our{" "}
          <a href="/privacy-policy" hrefLang="en" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
            Privacy Policy
          </a>
          <span>.</span>
        </p>
      </LegalSection>

      {/* VAT Status */}
      <LegalSection title="IVA / VAT">
        <p className="text-muted-foreground text-sm">
          {PRICING.vatStatus}
        </p>
      </LegalSection>

      {/* Livro de Reclamações */}
      <LegalSection title="Livro de Reclamações / Complaints Book">
        <p className="mb-2">
          <strong>Livro de Reclamações Eletrónico:</strong>{" "}
          <a
            href={LIVRO_RECLAMACOES.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            {LIVRO_RECLAMACOES.url}
          </a>
        </p>
        <p className="text-muted-foreground text-sm">
          Para apresentar uma reclamação, aceda ao Livro de Reclamações Eletrónico.
        </p>
        <p className="text-muted-foreground text-sm">
          To file a complaint, access the Electronic Complaints Book.
        </p>
      </LegalSection>

      {/* Alternative Dispute Resolution */}
      <LegalSection title="Resolução Alternativa de Litígios / Alternative Dispute Resolution">
        <p className="text-muted-foreground text-sm mb-2">
          Em caso de litígio, o consumidor pode recorrer a uma entidade de Resolução Alternativa de Litígios (RAL).
        </p>
        {RAL.entityName ? (
          <div className="text-sm space-y-1">
            <p><strong>Entidade RAL:</strong> {RAL.entityName}</p>
            <p><strong>Morada:</strong> {RAL.entityAddress}</p>
            <p><strong>Website:</strong> <a href={RAL.entityWebsite} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">{RAL.entityWebsite}</a></p>
            <p><strong>Email:</strong> <a href={`mailto:${RAL.entityEmail}`} className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">{RAL.entityEmail}</a></p>
          </div>
        ) : (
          <div className="text-sm space-y-2">
            <p>
              We have not committed to a specific RAL entity. We aim to resolve any dispute{" "}
              <strong>directly</strong> with you first — please contact{" "}
              <a href={`mailto:${CONTACT.email}`} className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
                {CONTACT.email}
              </a>{" "}
              or file a complaint via the{" "}
              <a href={LIVRO_RECLAMACOES.url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
                Livro de Reclamações
              </a>
              .
            </p>
            <p className="text-muted-foreground">
              You may also use the{" "}
              <a href={AUTHORITIES.odr.url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
                EU Online Dispute Resolution
              </a>{" "}
              platform if a cross-border dispute arises.
            </p>
          </div>
        )}
      </LegalSection>

      {/* Additional Information */}
      <LegalSection title="Informações Adicionais / Additional Information">
        <p className="text-muted-foreground text-sm mb-2">
          Este aviso legal é fornecido em conformidade com a legislação portuguesa e europeia aplicável.
          Os tribunais portugueses têm jurisdição sobre qualquer litígio. Contudo, se for consumidor,
          pode sempre propor ações nos tribunais do Estado-Membro da UE em que reside, ao abrigo do
          Regulamento (UE) n.º 1215/2012 (Bruxelas I, versão reformulada) e do DL 24/2014.
        </p>
        <p className="text-muted-foreground text-sm">
          This imprint is provided in accordance with applicable Portuguese and European law. Portuguese
          courts have jurisdiction over any dispute. However, if you are a consumer, you may always bring
          proceedings in the courts of the EU member state in which you reside, under Regulation (EU)
          No 1215/2012 (Brussels I Recast) and DL 24/2014.
        </p>
      </LegalSection>
    </LegalPageLayout>
  )
}

export default ImprintPage
