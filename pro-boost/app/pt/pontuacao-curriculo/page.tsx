import { NextPage } from "next";
import { LegalPageLayout } from "@/components/legal/LegalPageLayout";
import { LegalSection } from "@/components/legal/LegalSection";
import { Badge } from "@/components/ui/badge";

const PontuacaoCurriculoPage: NextPage = () => {
	const criteria = [
		{ name: "Alinhamento de Palavras-chave e Relevância", weight: 18, description: "Extração de terminologia exata da descrição da vaga; palavras-chave usadas em contexto de realização (não forçadas); hard skills, soft skills e terminologia da indústria todas presentes; certificações nomeadas por completo." },
		{ name: "Evidência Baseada em Competências", weight: 15, description: "Cada competência comprovada com realização quantificável; equilíbrio 60/40 hard/soft skills; nível de proficiência demonstrado; literacia em IA demonstrada; inteligência emocional evidente; aprendizagem contínua visível." },
		{ name: "Realizações Quantificáveis", weight: 14, description: "Cada realização tem um número; € para receita/orçamento/poupança; % para crescimento/eficiência; tempo para velocidade/prazos; volume para escala; inclui comparações de contexto/baseline." },
		{ name: "Compatibilidade com Análise ATS", weight: 12, description: "Layout de coluna única; cabeçalhos de secção padrão (Experiência, Educação, Competências); fontes seguras para web (Arial, Calibri, Georgia); .docx ou PDF de texto; sem tabelas/elementos gráficos; informações de contato no corpo não em cabeçalhos/rodapés." },
		{ name: "Formato e Escaneabilidade Estrutural", weight: 10, description: "1 página (0-7 anos) ou 2 páginas (8+ anos); hierarquia clara; espaçamento consistente; fluxo lógico; informações mais importantes no topo; espaço em branco adequado; conteúdo alinhado à esquerda." },
		{ name: "Linguagem Orientada para Realizações", weight: 9, description: "Verbos de ação fortes (Liderou, Orquestrou, Construiu); foco em resultados não em deveres; tempo passado para funções anteriores; sem 'responsável por' ou voz passiva; demonstra iniciativa." },
		{ name: "Relevância para a Função Alvo", weight: 8, description: "Resumo adaptado à função alvo; experiência relevante priorizada; requisitos da vaga abordados explicitamente; conteúdo minimamente relevante removido; terminologia da indústria usada." },
		{ name: "Marca Profissional e Proposta de Valor", weight: 6, description: "Título/identidade profissional específico; proposta de valor clara; diferenciação única; narrativa consistente; voz autêntica (não genérica de IA); perspetiva da indústria." },
		{ name: "Visibilidade de Educação e Credenciais", weight: 4, description: "Grau, especialidade, escola, ano de formatura exibidos; certificações com datas; GPA se 3.5+ e início de carreira; honras relevantes; desenvolvimento profissional visível." },
		{ name: "Competências Modernas e Literacia em IA", weight: 2, description: "Ferramentas de IA usadas para produtividade (ChatGPT, Copilot, etc.); experiência em automação/scripting; stack de desenvolvimento moderno; plataformas cloud; ferramentas baseadas em dados; evidência de adaptabilidade tecnológica." },
		{ name: "Consistência e Atenção ao Detalhe", weight: 1, description: "Zero erros de ortografia/gramática; formatos de data consistentes; pontuação e capitalização consistentes; tempo verbal adequado; informações de contato corretas." },
		{ name: "Brevidade e Impacto", weight: 1, description: "Cada palavra justifica o seu lugar; sem enchimento; conteúdo de baixo impacto removido; conteúdo repetitivo eliminado; referências disponíveis mediante solicitação; sem linha 'disponível mediante solicitação'." },
	];

	const readinessLevels = [
		{ label: "Excelente", range: "85-100", color: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300", description: "O currículo cumpre as melhores práticas da indústria e está pronto para candidaturas." },
		{ label: "Bom", range: "70-84", color: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300", description: "O currículo é forte com pequenas melhorias possíveis." },
		{ label: "Necessita Melhorias", range: "50-69", color: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300", description: "O currículo tem áreas significativas para melhorar." },
		{ label: "Não Pronto", range: "0-49", color: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300", description: "O currículo requer revisão substancial antes do uso." },
	];

	return (
		<LegalPageLayout
			title="Guia de Pontuação de Currículos"
			description="Como funciona o nosso sistema de avaliação de currículos por IA"
			lastUpdated="20 de maio de 2026"
			navLinks={[
				{ href: "/pt/politica-de-privacidade", label: "Política de Privacidade" },
				{ href: "/pt/termos", label: "Termos" },
				{ href: "/cookies", label: "Cookies" },
				{ href: "/imprint", label: "Impressum" },
			]}
		>
			{/* Introdução */}
			<LegalSection title="Como Funciona a Pontuação">
				<p className="mb-4">
					O nosso sistema de avaliação de currículos alimentado por IA analisa o seu currículo
					contra 12 critérios que refletem as práticas modernas de contratação e os requisitos
				 dos sistemas ATS (Applicant Tracking System). Cada critério é pontuado de 0-10,
					e a pontuação geral (0-100) é calculada usando média ponderada.
				</p>
				<p>
					Este sistema de pontuação baseia-se em investigação de 2026 sobre as melhores práticas
					de avaliação de currículos na era da IA e foi concebido para ajudá-lo a compreender
					os pontos fortes e fracos do seu currículo.
				</p>
			</LegalSection>

			{/* Os 12 Critérios */}
			<LegalSection title="Critérios de Avaliação">
				<p className="mb-4">
					O seu currículo é avaliado contra os seguintes 12 critérios. Cada critério recebe
					uma pontuação de 0-10, e a pontuação geral é uma média ponderada.
				</p>
				<div className="space-y-4">
					{criteria.map((criterion, index) => (
						<div key={index} className="border rounded-lg p-4">
							<div className="flex items-start justify-between mb-2">
								<h3 className="font-semibold">{criterion.name}</h3>
								<Badge variant="outline">{criterion.weight}%</Badge>
							</div>
							<p className="text-sm text-muted-foreground">{criterion.description}</p>
						</div>
					))}
				</div>
			</LegalSection>

			{/* Cálculo da Pontuação */}
			<LegalSection title="Como as Pontuações São Calculadas">
				<p className="mb-4">
					Cada critério é pontuado independentemente de 0-10 com base na qualidade com que
					o seu currículo demonstra as qualidades descritas. A pontuação final é calculada
					usando uma média ponderada:
				</p>
				<div className="bg-muted p-4 rounded-lg mb-4">
					<p className="font-mono text-sm">
						Pontuação Geral = Σ(Pontuação do Critério × Peso) ÷ 100
					</p>
				</div>
				<p>
					Por exemplo, se pontuar 8/10 em Alinhamento de Palavras-chave (peso 18%) e 7/10 em
					Evidência Baseada em Competências (peso 15%), esses critérios contribuem com (8×0,18) + (7×0,15) = 2,49
					pontos para a sua pontuação geral.
				</p>
			</LegalSection>

			{/* Níveis de Prontidão */}
			<LegalSection title="Níveis de Prontidão">
				<p className="mb-4">
					Com base na sua pontuação geral, o seu currículo é classificado num de quatro níveis de prontidão:
				</p>
				<div className="grid md:grid-cols-2 gap-4">
					{readinessLevels.map((level, index) => (
						<div key={index} className={`border rounded-lg p-4 ${level.color}`}>
							<div className="flex items-center justify-between mb-2">
								<h3 className="font-semibold">{level.label}</h3>
								<span className="text-sm font-mono">{level.range}</span>
							</div>
							<p className="text-sm">{level.description}</p>
						</div>
					))}
				</div>
			</LegalSection>

			{/* Limitações */}
			<LegalSection title="Limitações e Avisos">
				<p className="mb-4">
					Compreenda as limitações deste sistema de pontuação:
				</p>
				<ul className="list-disc pl-5 space-y-2">
					<li><strong>Avaliação por IA:</strong> As pontuações são geradas por IA e podem não refletir o juízo humano ou expectativas específicas da indústria.</li>
					<li><strong>Apenas Orientação:</strong> As pontuações destinam-se a orientação para melhoria, não como medidas definitivas de empregabilidade.</li>
					<li><strong>O Contexto Importa:</strong> O currículo ideal varia por indústria, função, nível de experiência e localização geográfica.</li>
					<li><strong>Sem Garantia:</strong> Uma pontuação elevada não garante entrevistas ou ofertas de emprego. Uma pontuação baixa não significa que não está qualificado.</li>
					<li><strong>Revisão Humana:</strong> Recomendamos que o seu currículo seja revisto por profissionais da sua indústria alvo.</li>
				</ul>
			</LegalSection>

			{/* Revisão Humana */}
			<LegalSection title="Direito a Revisão Humana">
				<p className="mb-4">
					Ao abrigo do Artigo 22.º do RGPD, tem direito a solicitar revisão humana de decisões
					automatizadas sobre o seu currículo. Para solicitar revisão humana:
				</p>
				<ol className="list-decimal pl-5 space-y-2">
					<li>Contacte-nos em <a href="mailto:hello@proboost.pt" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">hello@proboost.pt</a></li>
					<li>Use o assunto "Pedido de Revisão Humana"</li>
					<li>Inclua os seus resultados de avaliação (pontuações e feedback)</li>
					<li>Forneceremos uma revisão humana dentro de 14 dias</li>
				</ol>
			</LegalSection>

			{/* Tratamento de Dados */}
			<LegalSection title="Tratamento de Dados">
				<p>
					O conteúdo do seu currículo é processado pelo nosso fornecedor de IA alojado na UE (LLMBase, Alemanha) para
					gerar pontuações e feedback. Para informações sobre como os seus dados são tratados,
					consulte a nossa{" "}
					<a href="/pt/politica-de-privacidade" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
						Política de Privacidade
					</a>.
				</p>
			</LegalSection>
		</LegalPageLayout>
	);
};

export default PontuacaoCurriculoPage;
