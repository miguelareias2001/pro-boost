import { NextPage } from "next";
import { LegalPageLayout } from "@/components/legal/LegalPageLayout";
import { LegalSection } from "@/components/legal/LegalSection";
import { LegalAlert } from "@/components/legal/LegalAlert";
import { LanguageToggle } from "@/components/legal/language-toggle";
import {
  COMPANY,
  CONTACT,
  BUSINESS,
  AUTHORITIES,
  LEGAL_DATES,
  DATA_RETENTION,
} from "@/lib/legal-constants";

const PoliticaDePrivacidadePage: NextPage = () => {
  return (
    <LegalPageLayout
      title="Política de Privacidade"
      description="Como recolhemos, utilizamos e protegemos as suas informações"
      lastUpdated={LEGAL_DATES.lastUpdated}
      navLinks={[
        { href: "/pt/politica-de-privacidade", label: "Política de Privacidade" },
        { href: "/pt/termos", label: "Termos" },
        { href: "/cookies", label: "Cookies" },
        { href: "/imprint", label: "Impressum" },
      ]}
    >
      <LanguageToggle
        currentLocale="pt"
        enHref="/privacy-policy"
        ptHref="/pt/politica-de-privacidade"
      />

      {/* Secção 1: Introdução */}
      <LegalSection title="1. Introdução">
        <p>
          O Pro Boost (&quot;nós&quot;, &quot;nosso&quot; ou &quot;nos&quot;) está empenhado
          em proteger a sua privacidade. Esta Política de Privacidade explica como recolhemos,
          utilizamos, divulgamos e salvaguardamos as suas informações quando utiliza o
          nosso serviço de geração de documentos com inteligência artificial.
        </p>
        <p className="text-muted-foreground">
          Por favor leia esta política com atenção. Se não concorda com os termos
          desta política de privacidade, por favor não aceda ao serviço.
        </p>
      </LegalSection>

      {/* Secção 2: Responsável pelo Tratamento */}
      <LegalSection title="2. Responsável pelo Tratamento">
        <p>
          <strong>Prestador do Serviço:</strong> {COMPANY.fullName}
          <br />
          <strong>Email:</strong>{" "}
          <a
            href={`mailto:${CONTACT.email}`}
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            {CONTACT.email}
          </a>
          <br />
          <strong>NIF:</strong> {COMPANY.nif}
          <br />
          <strong>Morada:</strong> {CONTACT.address.street},{" "}
          {CONTACT.address.postalCode} {CONTACT.address.city},{" "}
          {CONTACT.address.country}
        </p>
        <p className="text-muted-foreground">
          Para questões relacionadas com a proteção de dados, contacte-nos através
          do email acima com o assunto &quot;Pedido de Proteção de Dados&quot;.
        </p>
      </LegalSection>

      {/* Secção 3: Dados que Recolhemos */}
      <LegalSection title="3. Dados que Recolhemos">
        <p className="font-semibold mb-2">3.1 Informações que Fornece</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong>Dados pessoais:</strong> Nome, endereço de email, número de telefone
            (opcional)
          </li>
          <li>
            <strong>Informação profissional:</strong> Cargo, empresa, experiência
            profissional, educação, competências
          </li>
          <li>
            <strong>Conteúdo do documento:</strong> Texto e informações do currículo
          </li>
          <li>
            <strong>Informação de pagamento:</strong> Pagamento processado de forma segura
            através da Stripe (nunca acedemos aos seus dados do cartão)
          </li>
        </ul>

        <p className="font-semibold mb-2 mt-4">3.2 Informações Recolhidas Automaticamente</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong>Informação do dispositivo:</strong> Tipo de navegador, sistema operativo,
            tipo de dispositivo
          </li>
          <li>
            <strong>Dados de utilização:</strong> Páginas visitadas, funcionalidades
            utilizadas, tempo despendido (para melhoria do serviço)
          </li>
          <li>
            <strong>Dados técnicos:</strong> Endereço IP (anonimizado quando possível),
            identificadores do navegador
          </li>
        </ul>

        <LegalAlert variant="success" title="Sem Rastreio Comportamental">
          Não utilizamos Google Analytics, Facebook Pixel ou serviços de rastreio comportamental
          ou publicitário semelhantes, nem o rastreamos entre outros websites. Podemos utilizar uma
          ferramenta de analítica autoalojada, sem cookies e anónima (Umami), que regista apenas
          visualizações de página agregadas e não trata dados pessoais. Consulte a nossa{" "}
          <a href="/cookies" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
            Política de Cookies
          </a>{" "}para detalhes.
        </LegalAlert>
      </LegalSection>

      {/* Secção 4: Base Legal para o Tratamento */}
      <LegalSection title="4. Base Legal para o Tratamento">
        <table className="min-w-full border-collapse text-sm">
          <thead>
            <tr className="border-b">
              <th className="text-left p-2 font-semibold">Finalidade</th>
              <th className="text-left p-2 font-semibold">Base Legal (RGPD)</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b">
              <td className="p-2">
                Gerar avaliações de currículos e currículos otimizados por IA
              </td>
              <td className="p-2">Art. 6.º(1)(b) Execução do contrato</td>
            </tr>
            <tr className="border-b">
              <td className="p-2">Processar pagamentos através da Stripe</td>
              <td className="p-2">Art. 6.º(1)(b) Execução do contrato</td>
            </tr>
            <tr className="border-b">
              <td className="p-2">
                Melhorar a qualidade do serviço e resolver problemas técnicos
              </td>
              <td className="p-2">Art. 6.º(1)(f) Interesse legítimo</td>
            </tr>
            <tr className="border-b">
              <td className="p-2">Responder a solicitações e fornecer apoio</td>
              <td className="p-2">Art. 6.º(1)(f) Interesse legítimo</td>
            </tr>
            <tr className="border-b">
              <td className="p-2">
                Cumprir obrigações legais (fiscais, contabilísticas)
              </td>
              <td className="p-2">Art. 6.º(1)(c) Obrigação legal</td>
            </tr>
          </tbody>
        </table>
      </LegalSection>

      {/* Secção 5: Como Utilizamos os Seus Dados */}
      <LegalSection title="5. Como Utilizamos os Seus Dados">
        <p className="mb-4">
          O conteúdo do seu documento é enviado para a API da LLMBase (LLMBase GmbH, Alemanha)
          para gerar o resultado solicitado. A LLMBase opera inteiramente dentro da UE.
          Implementamos as seguintes salvaguardas:
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>Os dados são transmitidos de forma segura através de HTTPS para servidores localizados na UE (Alemanha, Suíça, Países Baixos, Finlândia)</li>
          <li>
            A LLMBase não utiliza os seus dados para treinar modelos — retenção de dados
            zero por defeito
          </li>
          <li>
            O tratamento dos dados está sujeito à{" "}
            <a
              href="https://llmbase.ai/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
            >
              política de privacidade da LLMBase
            </a>
          </li>
        </ul>
        <p className="text-muted-foreground mt-2">
          <strong>Importante:</strong> Não submeta dados pessoais sensíveis (saúde,
          convicções religiosas, opiniões políticas, registo criminal, dados
          biométricos) a menos que seja absolutamente necessário para o seu documento.
        </p>
      </LegalSection>

      {/* Secção 6: Processamento de Fotos */}
      <LegalSection title="6. Processamento de Fotos">
        <p>
          Quando carrega um currículo PDF que contém uma foto, o nosso sistema extrai automaticamente
          a foto para incluir no seu currículo gerado.
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li><strong>Finalidade:</strong> Incluir a sua foto no documento de currículo gerado</li>
          <li><strong>Processamento:</strong> As fotos são extraídas automaticamente dos PDFs carregados</li>
          <li><strong>Retenção:</strong> As fotos não são armazenadas nos nossos servidores após a geração</li>
          <li><strong>Base Legal:</strong> Art. 6.º(1)(b) RGPD — Execução do contrato</li>
        </ul>
        <p className="text-muted-foreground mt-2">
          <strong>Sem Reconhecimento Facial:</strong> Não realizamos reconhecimento facial, análise biométrica
          ou qualquer perfilagem automatizada com base em fotos. As fotos são usadas apenas para geração de documentos.
        </p>
      </LegalSection>

      {/* Secção 7: Decisões Automatizadas */}
      <LegalSection title="7. Decisões Automatizadas">
        <p className="mb-4">
          O nosso sistema de avaliação de currículos toma decisões automatizadas sobre a qualidade
          do currículo com base em critérios predefinidos. Esta secção explica como funciona
          e quais são os seus direitos.
        </p>

        <p className="font-semibold mb-2">Natureza das Decisões Automatizadas</p>
        <ul className="list-disc pl-5 space-y-1 mb-4">
          <li>O seu currículo é pontuado contra 12 critérios objetivos</li>
          <li>Cada critério recebe uma pontuação de 0-10</li>
          <li>Uma pontuação geral (0-100) é calculada usando média ponderada</li>
          <li>O sistema fornece feedback e sugestões de melhoria</li>
        </ul>

        <p className="font-semibold mb-2">Critérios e Lógica</p>
        <p className="mb-4">
          Os critérios de avaliação medem a eficácia do currículo incluindo alinhamento de palavras-chave,
          evidência de competências, realizações quantificáveis, compatibilidade ATS, formato, linguagem,
          relevância, marca profissional, educação, literacia em IA, consistência e brevidade.
          Para uma explicação detalhada de cada critério, consulte o nosso{" "}
          <a href="/pt/pontuacao-curriculo" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
            Guia de Pontuação de Currículos
          </a>.
        </p>

        <p className="font-semibold mb-2">Significado e Consequências</p>
        <p className="mb-4">
          A pontuação da avaliação fornece orientação para melhorar o seu currículo. Não determina
          a elegibilidade para emprego nem garante resultados profissionais. A pontuação é uma
          ferramenta informativa para ajudar a compreender pontos fortes e fracos do seu currículo.
        </p>

        <p className="font-semibold mb-2">Direito a Revisão Humana</p>
        <p>
          Tem direito a solicitar revisão humana da avaliação automatizada e a contestar os resultados.
          Para solicitar revisão humana, contacte-nos em{" "}
          <a href={`mailto:${CONTACT.email}`} className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
            {CONTACT.email}
          </a>{" "}
          com o assunto "Pedido de Revisão Humana". Forneceremos uma revisão dentro de 14 dias.
        </p>
      </LegalSection>

      {/* Secção 8: Partilha de Dados */}
      <LegalSection title="8. Partilha de Dados">
        <p className="font-semibold mb-2">8.1 Stripe (Processamento de Pagamentos)</p>
        <p className="mb-4">
          Os pagamentos são processados pela Stripe, Inc. A Stripe é um processador de
          pagamentos{" "}
          <a
            href="https://stripe.com/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            em conformidade com o PCI DSS
          </a>
          . Os dados do seu cartão nunca chegam aos nossos servidores. A política de
          privacidade da Stripe aplica-se aos dados de pagamento.
        </p>

        <p className="font-semibold mb-2">8.2 LLMBase (Geração de Documentos)</p>
        <p className="mb-4">
          Utilizamos a API da LLMBase (LLMBase GmbH, Alemanha) para a avaliação e geração de
          currículos por IA. O conteúdo do seu documento é enviado para servidores da LLMBase
          localizados dentro da União Europeia (Alemanha, Suíça, Países Baixos, Finlândia).
          Nenhuns dados são transferidos para fora do EEE para processamento de IA.
        </p>

        <p className="font-semibold mb-2">8.3 Fornecedor de Alojamento</p>
        <p className="mb-4">
          O nosso website está alojado na {BUSINESS.hostingProvider}, que pode ter acesso
          a registos do servidor para fins de apoio técnico.
        </p>

        <p className="font-semibold mb-2">8.4 Não Venda de Dados</p>
        <p>
          Não vendemos, alugamos ou comercializamos as suas informações pessoais com
          terceiros para fins de marketing.
        </p>
      </LegalSection>

      {/* Secção 7: Transferências Internacionais */}
      <LegalSection title="9. Transferências Internacionais de Dados">
        <p>
          O nosso processamento de IA (LLMBase, alojado na UE) não transfere dados para
          fora do EEE. Alguns outros serviços que utilizamos (por exemplo, Stripe para
          pagamentos) podem processar dados fora do Espaço Económico Europeu (EEE).
          Quando os dados são transferidos para fora do EEE, asseguramos que existem
          salvaguardas adequadas, incluindo:
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            Cláusulas Contratuais-Tipo (CCT) aprovadas pela Comissão Europeia
          </li>
          <li>
            Conformidade com as decisões de adequação do RGPD quando aplicável
          </li>
          <li>
            Contratos com sub-processadores que exigem proteção de dados ao nível do RGPD
          </li>
        </ul>
      </LegalSection>

      {/* Secção 8: Retenção de Dados */}
      <LegalSection title="10. Retenção de Dados">
        <p className="font-semibold mb-2">10.1 Dados do Lado do Cliente</p>
        <p className="mb-4">
          Os documentos gerados são descarregados para o seu dispositivo e não são
          armazenados nos nossos servidores.
        </p>

        <p className="font-semibold mb-2">10.2 Dados de Formulário</p>
        <p className="mb-4">
          Os dados introduzidos nos formulários são temporariamente armazenados no localStorage
          do seu navegador para conveniência durante a sua sessão. Estes dados não são
          transmitidos para os nossos servidores.
        </p>

        <p className="font-semibold mb-2">10.3 Registos de Pagamento</p>
        <p className="mb-4">
          Os registos de pagamento são retidos pela Stripe de acordo com a sua política de
          retenção de dados e pela lei fiscal portuguesa ({DATA_RETENTION.paymentData.period} para
          fins contabilísticos).
        </p>

        <p className="font-semibold mb-2">10.4 Tokens de Crédito</p>
        <p className="mb-4">
          Os tokens JWT de crédito têm um período de validade de {DATA_RETENTION.creditTokens.period}.
        </p>

        <p className="font-semibold mb-2">10.5 Consentimento de Cookies</p>
        <p>
          A sua preferência de consentimento de cookies é armazenada durante{" "}
          {DATA_RETENTION.consentCookies.period}. Consulte a nossa{" "}
          <a
            href="/cookies"
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            Política de Cookies
          </a>{" "}
          para detalhes.
        </p>
      </LegalSection>

      {/* Secção 9: Os Seus Direitos */}
      <LegalSection title="11. Os Seus Direitos (RGPD)">
        <p className="mb-4">
          Nos termos do RGPD, tem os seguintes direitos relativamente aos seus dados pessoais:
        </p>
        <ul className="list-disc pl-5 space-y-1 mb-4">
          <li>
            <strong>Direito de Acesso (Art. 15.º):</strong> Solicitar uma cópia dos seus
            dados pessoais
          </li>
          <li>
            <strong>Direito de Retificação (Art. 16.º):</strong> Corrigir dados
            inexactos ou incompletos
          </li>
          <li>
            <strong>Direito ao Apagamento (Art. 17.º):</strong> Solicitar a eliminação
            dos seus dados pessoais
          </li>
          <li>
            <strong>Direito à Limitação (Art. 18.º):</strong> Limitar a forma como
            utilizamos os seus dados
          </li>
          <li>
            <strong>Direito à Portabilidade (Art. 20.º):</strong> Receber os seus dados
            num formato estruturado
          </li>
          <li>
            <strong>Direito de Oposição (Art. 21.º):</strong> Opor-se ao tratamento
            baseado em interesse legítimo
          </li>
          <li>
            <strong>Direito de Retirar o Consentimento:</strong> Retirar o consentimento a qualquer
            momento (apenas com efeito futuro)
          </li>
        </ul>

        <p className="font-semibold mb-2">Como Exercer os Seus Direitos</p>
        <p className="mb-4">
          Envie-nos um email para{" "}
          <a
            href={`mailto:${CONTACT.email}`}
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            {CONTACT.email}
          </a>{" "}
          com o assunto &quot;Pedido de Direitos de Dados&quot;. Responderemos dentro de 30 dias.
        </p>

        <p className="font-semibold mb-2">Direito de Apresentar Reclamação</p>
        <p>
          Tem o direito de apresentar uma reclamação junto da Comissão Nacional de
          Proteção de Dados (CNPD):{" "}
          <a
            href={AUTHORITIES.cnpd.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            {AUTHORITIES.cnpd.url}
          </a>
        </p>

        <p className="mt-4">
          Para mais informações sobre os seus direitos, consulte a nossa{" "}
          <a
            href="/data-rights"
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            página de direitos de dados
          </a>
          .
        </p>
      </LegalSection>

      {/* Secção 10: Segurança */}
      <LegalSection title="12. Segurança">
        <p className="mb-4">
          Implementamos medidas técnicas e organizativas adequadas para proteger os seus dados:
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong>Encriptação:</strong> HTTPS/TLS para toda a transmissão de dados
          </li>
          <li>
            <strong>Segurança de pagamentos:</strong> Certificação Stripe PCI DSS Nível 1
          </li>
          <li>
            <strong>Controlos de acesso:</strong> Acesso limitado aos dados dos utilizadores
          </li>
          <li>
            <strong>Sem armazenamento no servidor:</strong> O conteúdo dos documentos não é
            armazenado permanentemente nos nossos servidores
          </li>
        </ul>
        <p className="text-muted-foreground mt-2">
          Apesar dos nossos esforços, nenhum método de transmissão pela Internet é
          100% seguro.
        </p>
      </LegalSection>

      {/* Secção 11: Menores de Idade */}
      <LegalSection title="13. Menores de Idade">
        <p>
          O nosso serviço não se destina a menores de 16 anos. Não recolhemos
          intencionalmente informações pessoais de menores de 16 anos. Se é pai,
          mãe ou tutor e acredita que o seu filho forneceu dados pessoais, contacte-nos
          imediatamente.
        </p>
      </LegalSection>

      {/* Secção 12: Cookies */}
      <LegalSection title="14. Cookies">
        <p>
          Utilizamos apenas cookies essenciais necessários para o funcionamento do site. Não
          utilizamos cookies de análise ou marketing. Para informações detalhadas,
          consulte a nossa{" "}
          <a
            href="/cookies"
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            Política de Cookies
          </a>
          .
        </p>
      </LegalSection>

      {/* Secção 13: Alterações a esta Política */}
      <LegalSection title="15. Alterações a esta Política de Privacidade">
        <p className="mb-4">
          Podemos atualizar esta política de privacidade periodicamente. Notificá-lo-emos de
          quaisquer alterações materiais através de:
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            Publicação da nova política nesta página com uma data de
            &quot;Última atualização&quot; revista
          </li>
          <li>
            Envio de email se tiver uma conta connosco
          </li>
        </ul>
        <p className="text-muted-foreground">
          A sua utilização continuada do serviço após a data de entrada em vigor
          constitui aceitação da política atualizada.
        </p>
      </LegalSection>

      {/* Secção 14: Contacto */}
      <LegalSection title="16. Contacto">
        <p className="mb-4">
          Para questões, preocupações ou pedidos relacionados com esta política
          de privacidade ou os seus dados pessoais:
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
        <p className="mt-4">
          <strong>Autoridade de controlo:</strong>{" "}
          <a
            href={AUTHORITIES.cnpd.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            {AUTHORITIES.cnpd.name}
          </a>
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

export default PoliticaDePrivacidadePage;
