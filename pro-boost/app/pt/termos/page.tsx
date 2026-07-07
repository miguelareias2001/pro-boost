import { NextPage } from "next";
import { LegalPageLayout } from "@/components/legal/LegalPageLayout";
import { LegalSection } from "@/components/legal/LegalSection";
import { LegalAlert } from "@/components/legal/LegalAlert";
import { LanguageToggle } from "@/components/legal/language-toggle";
import {
  COMPANY,
  CONTACT,
  AUTHORITIES,
  LEGAL_DATES,
  PRICING,
  LIVRO_RECLAMACOES,
} from "@/lib/legal-constants";

const TermosPage: NextPage = () => {
  return (
    <LegalPageLayout
      title="Termos de Serviço"
      description="Termos legais para a utilização dos serviços Pro Boost"
      lastUpdated={LEGAL_DATES.lastUpdated}
      navLinks={[
        { href: "/pt/politica-de-privacidade", label: "Política de Privacidade" },
        { href: "/pt/termos", label: "Termos" },
        { href: "/cookies", label: "Cookies" },
        { href: "/imprint", label: "Impressum" },
      ]}
    >
      <LanguageToggle currentLocale="pt" enHref="/terms" ptHref="/pt/termos" />

      {/* Secção 1: Aceitação dos Termos */}
      <LegalSection title="1. Aceitação dos Termos">
        <p>
          Ao aceder ou utilizar o Pro Boost (&quot;Serviço&quot;), concorda ficar vinculado
          a estes Termos de Serviço (&quot;Termos&quot;). Se não concorda com estes Termos,
          por favor não utilize o Serviço.
        </p>
        <p className="text-muted-foreground">
          Estes Termos constituem um acordo juridicamente vinculativo entre si e{" "}
          <strong>{COMPANY.fullName}</strong>, a operar como{" "}
          <strong>{COMPANY.brandName}</strong>.
        </p>
      </LegalSection>

      {/* Secção 2: Descrição do Serviço */}
      <LegalSection title="2. Descrição do Serviço">
        <p className="mb-4">
          O Pro Boost é um serviço de otimização de currículos com inteligência
          artificial que cria documentos profissionais através de:
        </p>
        <ul className="list-disc pl-5 space-y-1 mb-4">
          <li>Avaliação e análise de currículos</li>
          <li>Geração de currículos otimizados por IA</li>
        </ul>
        <p>
          O serviço é fornecido &quot;tal como está&quot; e reservamo-nos o direito de
          modificar, suspender ou descontinuar qualquer aspeto do serviço a qualquer momento.
        </p>
      </LegalSection>

      {/* Secção 3: Responsabilidades do Utilizador */}
      <LegalSection title="3. Responsabilidades do Utilizador">
        <p className="font-semibold mb-2">3.1 Informação Exata</p>
        <p className="mb-4">
          Concorda em fornecer informação exata, completa e atual ao utilizar o Serviço.
          É responsável por manter a exatidão de qualquer informação que forneça.
        </p>

        <p className="font-semibold mb-2">3.2 Utilização Lícita</p>
        <p className="mb-2">
          Concorda em utilizar o Serviço apenas para fins lícitos e de acordo com estes Termos.
        </p>
        <p className="mb-4">Não deve:</p>
        <ul className="list-disc pl-5 space-y-1 mb-4">
          <li>Utilizar o Serviço para criar documentos fraudulentos ou enganosos</li>
          <li>Submeter conteúdo que seja ilegal, prejudicial, ameaçador, abusivo ou difamatório</li>
          <li>Violar quaisquer leis ou regulamentos aplicáveis</li>
          <li>Infringir os direitos de propriedade intelectual de terceiros</li>
          <li>Utilizar o Serviço para se fazer passar por qualquer pessoa ou entidade</li>
        </ul>

        <p className="font-semibold mb-2">3.3 Segurança da Conta</p>
        <p>
          Quando as funcionalidades de conta forem implementadas, será responsável por manter
          a confidencialidade das suas credenciais de conta e por todas as atividades que ocorram
          na sua conta.
        </p>
      </LegalSection>

      {/* Secção 4: Termos de Pagamento */}
      <LegalSection title="4. Termos de Pagamento">
        <p className="font-semibold mb-2">4.1 Preços</p>
        <p className="mb-2">
          Todos os preços são apresentados em Euros (EUR). {PRICING.vatStatus}
        </p>
        <p className="mb-4">Preços em vigor:</p>
        <ul className="list-disc pl-5 space-y-1 mb-4">
          <li>Pacotes de créditos a partir de €2,00 (Trial: 1 crédito)</li>
          <li>Pacote Starter: €5,99 (3 créditos)</li>
          <li>Pacote Standard: €17,99 (10 créditos)</li>
          <li>Pacote Profissional: €39,99 (25 créditos)</li>
        </ul>
        <p>
          Cada crédito inclui uma avaliação completa do currículo mais a geração
          de um currículo melhorado. Consulte a nossa página de preços para detalhes completos.
        </p>

        <p className="font-semibold mb-2">4.2 Processamento de Pagamentos</p>
        <p className="mb-4">
          Os pagamentos são processados de forma segura através da Stripe, Inc. Ao fornecer
          informações de pagamento, declara que está autorizado a utilizar o método de
          pagamento e que todas as informações são exatas.
        </p>

        <p className="font-semibold mb-2">4.3 Política de Reembolso</p>
        <p className="mb-2">
          <strong>Produtos Digitais:</strong> Devido à natureza dos documentos digitais gerados
          por IA, os reembolsos geralmente não estão disponíveis após a geração
          do documento, exceto nos casos de:
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>Falha técnica da nossa parte que impeça a entrega do documento</li>
          <li>Cobranças duplicadas pelo mesmo serviço</li>
          <li>Outras circunstâncias excecionais ao nosso critério</li>
        </ul>
        <p className="text-muted-foreground mt-2">
          Para pedidos de reembolso, contacte-nos através de{" "}
          <a
            href={`mailto:${CONTACT.email}`}
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            {CONTACT.email}
          </a>
        </p>
      </LegalSection>

      {/* Secção 5: Direito de Resolução */}
      <LegalSection title="5. Direito de Resolução">
        <p className="mb-4">
          Nos termos do Decreto-Lei 24/2014 e da Diretiva 2011/83/UE, tem direito a resolver
          o contrato de compra de créditos no prazo de 14 dias civis após a data de
          celebração do contrato, sem necessidade de indicar qualquer motivo.
        </p>

        <p className="font-semibold mb-2">Exceção para Conteúdo Digital</p>
        <p className="mb-4">
          Para conteúdo digital (avaliações de currículos por IA e documentos gerados),
          o direito de resolução é renunciado quando, imediatamente antes de a IA avaliar o seu
          currículo, consente e reconhece expressamente a entrega imediata do serviço — através da
          caixa de consentimento apresentada antes da avaliação. Esta renúncia é permitida pela
          Diretiva 2011/83/UE, Artigo 16.º, alínea m). O seu consentimento é registado com a
          avaliação, juntamente com a respetiva data e hora.
        </p>

        <p className="mb-4">
          Para exercer o seu direito de resolução, consulte a nossa{" "}
          <a
            href="/withdrawal"
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            página de direito de resolução
          </a>{" "}
          para instruções detalhadas.
        </p>

        <p>
          Pode também apresentar uma reclamação através do{" "}
          <a
            href={LIVRO_RECLAMACOES.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            {LIVRO_RECLAMACOES.label}
          </a>
          , nos termos do Decreto-Lei 74/2017.
        </p>
      </LegalSection>

      {/* Secção 6: Propriedade Intelectual */}
      <LegalSection title="6. Propriedade Intelectual">
        <p className="font-semibold mb-2">6.1 Propriedade do Serviço</p>
        <p className="mb-4">
          O Serviço, incluindo toda a tecnologia, software, desenhos e conteúdo, é propriedade
          do Pro Boost e protegido pelas leis de propriedade intelectual. Não adquire qualquer
          direito de propriedade sobre o Serviço.
        </p>

        <p className="font-semibold mb-2">6.2 Documentos Gerados</p>
        <p className="mb-2">
          <strong>Mantém a propriedade</strong> do conteúdo que fornece para gerar documentos.
          Após a geração, os documentos são seus para utilização pessoal ou profissional.
        </p>
        <p className="text-muted-foreground mb-4">
          <strong>Importante:</strong> Os documentos gerados são fornecidos para sua utilização.
          É responsável por garantir a exatidão e adequação do conteúdo para o fim pretendido.
        </p>

        <p className="font-semibold mb-2">6.3 Conteúdo Gerado por IA</p>
        <p>
          O conteúdo gerado por IA pode incluir elementos inspirados nos dados de treino. Não
          garantimos que o conteúdo gerado é inteiramente original. É responsável por
          rever e editar os documentos gerados antes da utilização.
        </p>
      </LegalSection>

      {/* Secção 7: Limitação de Responsabilidade */}
      <LegalSection title="7. Limitação de Responsabilidade">
        <p className="mb-4">
          Na máxima extensão permitida pela lei aplicável, o Pro Boost não será
          responsável por:
        </p>
        <ul className="list-disc pl-5 space-y-1 mb-4">
          <li>Quaisquer danos indiretos, incidentais, especiais ou consequenciais</li>
          <li>Perda de lucros, dados, oportunidades de negócio ou reputação</li>
          <li>Exatidão ou qualidade do conteúdo gerado por IA</li>
          <li>Interrupções ou erros do serviço</li>
        </ul>

        <p className="font-semibold mb-2">Exclusão de Garantias</p>
        <p className="mb-2">
          O SERVIÇO É FORNECIDO &quot;TAL COMO ESTÁ&quot; E &quot;CONFORME DISPONÍVEL&quot;
          SEM GARANTIAS DE QUALQUER TIPO, QUER EXPRESSAS QUER IMPLÍCITAS, INCLUINDO, MAS NÃO
          SE LIMITANDO, ÀS GARANTIAS IMPLÍCITAS DE COMERCIALIZAÇÃO, ADEQUAÇÃO
          A UM FIM ESPECÍFICO OU NÃO VIOLAÇÃO.
        </p>
        <p className="text-muted-foreground">
          <strong>Nota:</strong> Nos termos da lei portuguesa e da UE, certas limitações de
          responsabilidade podem não se aplicar aos consumidores. Estas limitações não
          excluem a responsabilidade por morte ou lesão pessoal resultante da nossa negligência,
          fraude ou conduta dolosa.
        </p>
      </LegalSection>

      {/* Secção 8: Proteção de Dados */}
      <LegalSection title="8. Proteção de Dados">
        <p className="mb-4">
          A utilização do Serviço é também regida pela nossa{" "}
          <a
            href="/pt/politica-de-privacidade"
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            Política de Privacidade
          </a>
          , que explica como recolhemos, utilizamos e protegemos os seus dados pessoais.
        </p>
        <p className="mb-4">
          Ao utilizar o Serviço, consente o tratamento dos seus dados conforme descrito na
          Política de Privacidade, incluindo:
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            Transmissão do conteúdo do seu documento à LLMBase (alojada na UE, conforme RGPD)
            para avaliação e geração do currículo
          </li>
          <li>Processamento de pagamentos pela Stripe</li>
          <li>Utilização de cookies essenciais para a funcionalidade do serviço</li>
        </ul>
      </LegalSection>

      {/* Secção 9: Resolução de Litígios */}
      <LegalSection title="9. Resolução de Litígios">
        <p className="font-semibold mb-2">9.1 Lei Aplicável</p>
        <p className="mb-4">
          Estes Termos são regidos pelas leis de Portugal. Os regulamentos da UE podem também
          ser aplicáveis quando relevantes, incluindo as leis de proteção do consumidor
          e de proteção de dados.
        </p>

        <p className="font-semibold mb-2">9.2 Resolução de Litígios</p>
        <p className="mb-4">
          Em caso de litígio, recomendamos que nos contacte primeiro através de{" "}
          <a
            href={`mailto:${CONTACT.email}`}
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            {CONTACT.email}
          </a>{" "}
          para resolver o assunto de forma amigável.
        </p>

        <p className="font-semibold mb-2">9.3 Jurisdição</p>
        <p className="mb-4">
          Para quaisquer ações judiciais, os tribunais de Lisboa, Portugal, têm jurisdição
          exclusiva, salvo se as leis imperativas de proteção do consumidor dispuserem em contrário.
        </p>

        <p className="font-semibold mb-2">9.4 Resolução de Litígios em Línea</p>
        <p>
          Para consumidores residentes na UE, a Comissão Europeia disponibiliza uma plataforma
          de resolução de litígios em linha:{" "}
          <a
            href={AUTHORITIES.odr.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            {AUTHORITIES.odr.url}
          </a>
        </p>
      </LegalSection>

      {/* Secção 10: Alterações aos Termos */}
      <LegalSection title="10. Disposições Gerais">
        <p className="font-semibold mb-2">10.1 Integridade do Acordo</p>
        <p className="mb-4">
          Estes Termos, em conjunto com a Política de Privacidade e quaisquer outros avisos legais
          no Serviço, constituem o acordo integral entre si e o Pro Boost.
        </p>

        <p className="font-semibold mb-2">10.2 Renúncia</p>
        <p className="mb-4">
          A nossa falha em fazer cumprir qualquer direito ou disposição destes Termos não
          será considerada uma renúncia a esses direitos.
        </p>

        <p className="font-semibold mb-2">10.3 Divisibilidade</p>
        <p className="mb-4">
          Se qualquer disposição destes Termos for considerada inexequível, as disposições
          restantes manter-se-ão em pleno vigor e efeito.
        </p>

        <p className="font-semibold mb-2">10.4 Alterações aos Termos</p>
        <p>
          Podemos atualizar estes Termos periodicamente. Notificá-lo-emos de alterações
          materiais publicando os Termos atualizados nesta página com uma data de
          &quot;Última atualização&quot; revisada. A sua utilização continuada
          após a data de entrada em vigor constitui aceitação dos Termos atualizados.
        </p>
      </LegalSection>

      {/* Secção 11: Contacto */}
      <LegalSection title="11. Informações de Contacto">
        <p className="mb-4">
          Para questões sobre estes Termos ou para nos contactar sobre qualquer assunto:
        </p>
        <p className="mb-4">
          <strong>Email:</strong>{" "}
          <a
            href={`mailto:${CONTACT.email}`}
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            {CONTACT.email}
          </a>
        </p>
        <p>
          <strong>Morada:</strong>
          <br />
          {COMPANY.fullName}
          <br />
          {CONTACT.address.street}
          <br />
          {CONTACT.address.postalCode} {CONTACT.address.city}
        </p>
      </LegalSection>

      {/* Sobre este documento */}
      <LegalAlert variant="info" title="Sobre este documento">
        Este documento é redigido de boa fé e reflete a orientação atual portuguesa e europeia em
        matéria de consumo, proteção de dados e regulação da IA (incluindo CNPD, CEPD e Gabinete de IA
        da UE). Não constitui aconselhamento jurídico. Atualizamo-lo à medida que a legislação evolui.
        Se considerar que algo está incorreto, contacte info@pro-boost.pt.
      </LegalAlert>
    </LegalPageLayout>
  );
};

export default TermosPage;
