-- Banco de Scripts Comerciais — Clube de Parceiros Dona Flores
-- Insere os 20 scripts do banco na tabela public.scripts para todos os workspaces.
-- Idempotente: não duplica scripts cujo título já exista no workspace.

WITH bank (
  title,
  category,
  objective,
  channel,
  usage_context,
  message,
  arguments_list,
  recommended_next_step
) AS (
  VALUES
  (
    'Apresentação inicial do Clube',
    'Recrutamento',
    'Despertar interesse numa pessoa que ainda não conhece o Clube.',
    'WhatsApp / Mensagem privada',
    'Quando alguém demonstra curiosidade ou quando a coordenação inicia uma abordagem.',
    'Olá, [nome]! Já ouviste falar do Clube de Parceiros Dona Flores?

É uma iniciativa que permite a pessoas interessadas desenvolver uma actividade comercial ligada à Dona Flores, através da divulgação e indicação de potenciais clientes.

O parceiro recebe uma comissão de 20% quando uma venda é efectivamente concretizada e atribuída de acordo com as regras do Clube.

É uma oportunidade para desenvolver competências comerciais e criar uma fonte de rendimento extra.',
    '["Possibilidade de desenvolver uma actividade comercial.","Comissão de 20% por venda concretizada e atribuída.","Acesso ao catálogo e materiais comerciais.","Formação e acompanhamento da coordenação."]'::jsonb,
    'Perguntar se gostaria de conhecer melhor o funcionamento do Clube.'
  ),
  (
    'Apresentação do funcionamento',
    'Atendimento / Curiosidade',
    'Converter curiosidade em interesse real.',
    'WhatsApp',
    'Quando alguém pergunta: «Olá! Posso saber mais informações sobre isto?»',
    'Claro! O Clube de Parceiros Dona Flores é uma iniciativa de empreendedorismo digital que permite participar na divulgação e comercialização dos produtos da Dona Flores.

Funciona de forma simples: depois de te inscreveres, passas a ter acesso ao teu painel de parceiro, onde podes consultar os recursos disponíveis e acompanhar a tua actividade.

Sempre que uma venda for concretizada e atribuída a ti, recebes uma comissão de 20%.

Além disso, tens acesso a formação comercial e acompanhamento da coordenação.

Podes conhecer melhor e fazer a tua inscrição aqui:

https://donaflores.ao/parceiro/catalogo',
    '["Inscrição através da plataforma.","Painel individual de parceiro.","Comissão de 20%.","Formação e acompanhamento."]'::jsonb,
    'Incentivar a pessoa a conhecer a plataforma e concluir o cadastro.'
  ),
  (
    'Convite para conhecer o Clube',
    'Prospecção',
    'Convidar potenciais parceiros para conhecerem o projecto.',
    'WhatsApp / Mensagem privada',
    'Quando identificamos alguém que pode ter interesse em desenvolver uma actividade comercial.',
    'Olá, [nome]! Estou a acompanhar uma iniciativa da Dona Flores que acredito que poderá despertar o teu interesse.

Chama-se Clube de Parceiros Dona Flores e permite que pessoas desenvolvam uma actividade de divulgação e indicação de clientes, recebendo uma comissão de 20% pelas vendas concretizadas e atribuídas.

O projecto disponibiliza estrutura digital, catálogo, formação e acompanhamento.

Gostaria de partilhar contigo como funciona e perceber se é uma oportunidade que faz sentido para ti.',
    '["Actividade comercial com apoio de uma empresa.","Possibilidade de rendimento extra.","Desenvolvimento de competências de comunicação e vendas.","Acompanhamento da coordenação."]'::jsonb,
    'Obter autorização para apresentar o funcionamento do Clube.'
  ),
  (
    'Retoma de contacto com interessado',
    'Conversão de interessados',
    'Recuperar uma conversa que ficou sem decisão.',
    'WhatsApp',
    'Quando a pessoa recebeu as informações, mas ainda não se inscreveu.',
    'Olá, [nome]! Tudo bem?

Passo apenas para saber se tiveste oportunidade de analisar as informações que partilhei contigo sobre o Clube de Parceiros Dona Flores.

Gostaria de saber se ficou alguma dúvida sobre o funcionamento ou sobre a actividade dos parceiros.

Se houver algum ponto que ainda não esteja claro, posso ajudar-te a compreender melhor antes de tomares uma decisão.',
    '["Respeito pelo tempo de decisão.","Disponibilidade para esclarecer dúvidas.","Informação antes da inscrição.","Ausência de pressão para aderir."]'::jsonb,
    'Identificar a dúvida ou dificuldade que está a impedir a inscrição.'
  ),
  (
    'Boas-vindas ao Clube',
    'Integração',
    'Confirmar a entrada e estabelecer uma relação com o novo parceiro.',
    'WhatsApp',
    'Imediatamente após identificar um novo cadastro.',
    'Olá, [nome]!

Seja muito bem-vindo(a) ao Clube de Parceiros Dona Flores!

Confirmamos a tua entrada no nosso Clube. A partir deste momento, inicia-se uma jornada de integração, preparação e desenvolvimento comercial.

Sou [nome] e faço parte da coordenação. Estarei disponível para acompanhar os teus primeiros passos, esclarecer dúvidas e orientar-te durante o processo.

A nossa próxima sessão de apresentação e treinamento acontece quarta-feira, às 21h00.

Conta connosco nesta jornada!',
    '["Confirmação da inscrição.","Acolhimento individual.","Acompanhamento da coordenação.","Formação colectiva."]'::jsonb,
    'Enviar os materiais iniciais e confirmar a participação no próximo treinamento.'
  ),
  (
    'Verificação dos dados de inscrição',
    'Integração / Cadastro',
    'Garantir que o novo inscrito tem os dados necessários para iniciar a actividade.',
    'WhatsApp',
    'Quando o parceiro precisa completar ou corrigir informações cadastrais.',
    'Olá, [nome]!

Estamos a organizar a tua integração no Clube de Parceiros Dona Flores.

Antes de avançarmos, precisamos confirmar se o teu cadastro está devidamente preenchido e se tens acesso ao teu painel.

Caso exista alguma informação em falta, poderemos orientar-te para completares o processo.

É importante que tenhas o acesso funcional, pois será através do painel que poderás acompanhar a tua actividade e consultar as informações disponibilizadas pelo Clube.',
    '["Cadastro completo facilita o acompanhamento.","O painel é o espaço individual do parceiro.","Os dados permitem estabelecer contacto e prestar suporte."]'::jsonb,
    'Confirmar o acesso ao painel e identificar eventuais informações em falta.'
  ),
  (
    'Convite para treinamento',
    'Formação / Integração',
    'Garantir a participação dos novos parceiros na formação.',
    'WhatsApp',
    'Antes da sessão colectiva de quarta-feira.',
    'Olá, [nome]!

Quero lembrar-te que temos a nossa sessão de apresentação e treinamento comercial esta quarta-feira, às 21h00.

Será um momento importante para compreenderes melhor o funcionamento do Clube, conheceres a dinâmica comercial e aprenderes como iniciar as tuas primeiras abordagens.

Não queremos que fiques apenas com uma inscrição realizada. Queremos que compreendas como funciona a actividade e saibas exactamente por onde começar.

Contamos contigo!',
    '["Explicação prática do funcionamento.","Orientação sobre produtos e catálogo.","Exercícios de abordagem comercial.","Preparação para iniciar a actividade."]'::jsonb,
    'Confirmar presença na sessão.'
  ),
  (
    'Início da actividade comercial',
    'Activação comercial',
    'Fazer o parceiro passar da formação para a execução.',
    'WhatsApp',
    'Imediatamente depois do treinamento.',
    'Olá, [nome]!

Agora que já tivemos a oportunidade de conhecer melhor o funcionamento do Clube e trabalhar algumas técnicas comerciais, chegou o momento de colocar o conhecimento em prática.

O primeiro passo é escolheres um produto do catálogo, identificares pessoas que possam ter interesse e começares as tuas primeiras abordagens.

Não precisas de dominar tudo de uma vez. O importante é começares, registares as oportunidades e procurares melhorar a cada contacto.

A coordenação continuará disponível para te orientar.',
    '["A aprendizagem deve transformar-se em actividade.","Começar com produtos conhecidos facilita a abordagem.","A prospecção permite identificar potenciais clientes.","A coordenação acompanha as primeiras dificuldades."]'::jsonb,
    'Pedir ao parceiro que escolha um produto e identifique os primeiros potenciais clientes.'
  ),
  (
    'Orientação para divulgação',
    'Orientação comercial',
    'Ensinar o parceiro a iniciar a divulgação de forma estratégica.',
    'WhatsApp',
    'Quando o parceiro pergunta como conseguir os primeiros clientes.',
    'Para começares, recomendo que não divulges simplesmente todos os produtos ao mesmo tempo.

Escolhe primeiro alguns produtos do catálogo e procura identificar pessoas que possam ter interesse neles.

Por exemplo, podes começar por pessoas que estejam a preparar aniversários, pedidos especiais, surpresas românticas ou outras ocasiões em que as flores possam fazer parte da celebração.

Depois, apresenta os produtos de forma natural, procura compreender o que a pessoa pretende e encaminha-a para as opções adequadas.

Catálogo: https://donaflores.ao/parceiro/catalogo',
    '["Conhecer o produto antes de o apresentar.","Identificar necessidades antes de oferecer soluções.","Trabalhar públicos específicos.","Utilizar sempre o catálogo actualizado."]'::jsonb,
    'Escolher três produtos e identificar potenciais compradores.'
  ),
  (
    'Apresentação comercial inicial',
    'Prospecção comercial',
    'Iniciar uma conversa comercial sem parecer uma publicidade automática.',
    'WhatsApp',
    'Quando o parceiro pretende apresentar os produtos a alguém.',
    'Olá, [nome]! Tudo bem?

Queria partilhar contigo uma opção interessante da Dona Flores.

A marca disponibiliza diferentes opções de flores e arranjos para oferecer em ocasiões especiais, demonstrar carinho ou surpreender alguém.

Gostaria de saber se tens alguma ocasião especial em vista ou se gostarias de conhecer algumas das opções disponíveis.

Posso partilhar contigo o catálogo para veres o que temos.',
    '["Abordagem personalizada.","Identificação da ocasião.","Apresentação de produtos adequados.","Conversa orientada para a necessidade do cliente."]'::jsonb,
    'Enviar o catálogo e identificar o interesse do potencial cliente.'
  ),
  (
    'Identificação da necessidade do cliente',
    'Atendimento comercial',
    'Transformar interesse inicial numa oportunidade de compra.',
    'WhatsApp',
    'Quando alguém pergunta o preço ou demonstra interesse num buquê.',
    'Que bom que gostaste dessa opção!

Para te orientar melhor, gostaria de saber: estás a pensar oferecer o buquê em alguma ocasião especial ou é simplesmente uma surpresa?

Assim consigo ajudar-te a identificar a opção mais adequada.

Também podemos considerar o estilo, as cores e o orçamento que tens em mente.',
    '["Compreender a ocasião.","Identificar preferências.","Conhecer o orçamento.","Apresentar opções compatíveis com a necessidade."]'::jsonb,
    'Recolher as informações necessárias e apresentar opções do catálogo.'
  ),
  (
    'Recuperação de oportunidade comercial',
    'Follow-up comercial',
    'Retomar uma oportunidade sem pressionar o potencial cliente.',
    'WhatsApp',
    'Quando alguém demonstrou interesse, mas ainda não avançou com a compra.',
    'Olá, [nome]! Tudo bem?

Passo para saber se ainda estás a considerar aquela opção de flores que conversámos.

Se ainda tiveres interesse, posso ajudar-te a rever as opções e esclarecer qualquer dúvida que tenha ficado.

Caso os teus planos tenham mudado, não há problema. Fico disponível para quando precisares.',
    '["Recuperação de oportunidades.","Atendimento personalizado.","Disponibilidade para esclarecer dúvidas.","Respeito pela decisão do cliente."]'::jsonb,
    'Identificar se o cliente pretende avançar, precisa de esclarecimentos ou desistiu da compra.'
  ),
  (
    'Gestão da objecção de preço',
    'Gestão de objecções',
    'Responder a clientes que consideram o produto caro.',
    'WhatsApp',
    'Quando o cliente diz que o preço está acima do seu orçamento.',
    'Compreendo perfeitamente!

O mais importante é encontrarmos uma opção que esteja de acordo com aquilo que pretendes gastar.

A Dona Flores disponibiliza diferentes opções no catálogo, por isso podemos procurar uma alternativa que corresponda melhor ao teu orçamento, sem perder de vista a ocasião e o estilo que procuras.

Posso ajudar-te a encontrar outra opção?',
    '["Respeitar o orçamento do cliente.","Apresentar alternativas existentes no catálogo.","Não desvalorizar os produtos.","Não prometer descontos não autorizados."]'::jsonb,
    'Perguntar qual é o orçamento disponível e apresentar alternativas.'
  ),
  (
    'Como submeter uma venda',
    'Procedimento operacional',
    'Ensinar o parceiro a encaminhar correctamente uma venda.',
    'WhatsApp',
    'Quando o parceiro já tem um cliente interessado e pretende registar a venda.',
    'Excelente! Se já tens um cliente interessado, o próximo passo é registares a venda através do teu painel.

Segue estes passos:

1. Acede ao teu painel de parceiro.
2. Clica no botão «Venda».
3. Selecciona o tipo de buquê.
4. Indica a quantidade de flores pretendida.
5. Escolhe entre levantamento ou entrega.
6. Se for entrega, preenche os dados de localização e do destinatário.
7. Confirma as informações e submete o pedido.

Depois da submissão, a coordenação será notificada para dar seguimento ao processo.',
    '["O registo é feito no painel individual.","O formulário permite indicar os detalhes do pedido.","A coordenação recebe a notificação.","O parceiro pode acompanhar a evolução no painel."]'::jsonb,
    'Confirmar que o pedido foi submetido correctamente.'
  ),
  (
    'Avaliação inicial da actividade',
    'Activação / Acompanhamento',
    'Avaliar a actividade inicial e identificar dificuldades.',
    'WhatsApp',
    'Durante os primeiros sete dias após o treinamento.',
    'Olá, [nome]!

Gostaria de acompanhar como está a decorrer o teu início de actividade no Clube.

Já tiveste oportunidade de apresentar algum produto a potenciais clientes?

Quero perceber como estão a correr as primeiras abordagens, se já encontraste pessoas interessadas e se existe alguma dificuldade que esteja a impedir o teu avanço.

A ideia é ajudar-te a transformar os primeiros contactos em oportunidades reais.',
    '["Acompanhamento próximo.","Identificação de oportunidades.","Diagnóstico de dificuldades.","Orientação para a próxima acção."]'::jsonb,
    'Registar o estado da actividade e definir uma acção concreta.'
  ),
  (
    'Recuperação de parceiro sem actividade',
    'Recuperação / Activação',
    'Identificar o motivo da inactividade e incentivar o início.',
    'WhatsApp',
    'Quando o parceiro está inscrito, mas ainda não começou a divulgar ou abordar potenciais clientes.',
    'Olá, [nome]! Tudo bem?

Tenho acompanhado a tua entrada no Clube e gostaria de saber como está a correr a tua preparação para começares a actividade comercial.

Notei que ainda não avançámos para as primeiras abordagens e queria perceber se existe alguma dificuldade ou se precisas de mais orientação.

Podemos começar de forma simples: escolher um produto, identificar algumas pessoas que possam ter interesse e preparar juntos a primeira abordagem.

O importante é encontrarmos uma forma de começar.',
    '["Não presumir falta de interesse.","Identificar dificuldades reais.","Simplificar o primeiro passo.","Disponibilizar apoio prático."]'::jsonb,
    'Identificar o bloqueio e combinar a primeira actividade.'
  ),
  (
    'Apoio à conversão de oportunidades',
    'Conversão / Acompanhamento',
    'Ajudar o parceiro a transformar oportunidades em vendas.',
    'WhatsApp',
    'Quando o parceiro já tem pessoas interessadas, mas ainda não concretizou nenhuma venda.',
    'Olá, [nome]!

Vi que já começaste a identificar pessoas interessadas nos produtos, o que é um passo importante.

Agora precisamos de compreender o que está a acontecer entre o interesse inicial e a decisão de compra.

As pessoas estão a achar os preços elevados? Estão com dúvidas sobre os produtos? Estão a adiar a decisão ou falta alguma informação?

Se conseguirmos identificar o principal obstáculo, podemos trabalhar numa resposta mais adequada e melhorar as tuas possibilidades de conversão.',
    '["Interesse não significa necessariamente intenção imediata de compra.","É necessário identificar a objecção real.","O seguimento deve ter um propósito.","As respostas devem basear-se em informações confirmadas."]'::jsonb,
    'Analisar uma oportunidade real e definir como dar seguimento.'
  ),
  (
    'Comunicação de venda confirmada',
    'Reconhecimento / Resultados',
    'Informar o parceiro de que uma venda foi confirmada e orientar a consulta da comissão.',
    'WhatsApp',
    'Quando a coordenação confirma uma venda atribuída ao parceiro.',
    'Olá, [nome]!

Temos uma excelente notícia: a tua venda foi confirmada!

Parabéns por esta conquista e pelo trabalho realizado para transformar uma oportunidade numa venda concretizada.

A comissão correspondente já pode ser consultada no teu painel de parceiro.

Aproveita este resultado como motivação para continuares a desenvolver a tua actividade.

Parabéns pela conquista!',
    '["Reconhecimento da venda concretizada.","Valorização do esforço comercial.","Consulta da comissão no painel.","Incentivo à continuidade."]'::jsonb,
    'Orientar o parceiro a consultar o painel e confirmar o registo da comissão.'
  ),
  (
    'Reaproximação e recuperação',
    'Retenção / Recuperação',
    'Recuperar o relacionamento com parceiros que deixaram de participar.',
    'WhatsApp',
    'Quando um parceiro está há algum tempo sem actividade ou contacto.',
    'Olá, [nome]! Tudo bem contigo?

Já há algum tempo que não temos acompanhado a tua actividade no Clube e gostaria de saber como estás.

Sabemos que existem momentos em que outras responsabilidades acabam por ocupar a nossa atenção, por isso queria perceber se ainda tens interesse em continuar a desenvolver a tua actividade como parceiro.

Se quiseres retomar, podemos conversar sobre o teu ponto actual e definir uma forma simples de voltares a trabalhar.

Estamos disponíveis para te apoiar.',
    '["Preservar o relacionamento.","Compreender a situação do parceiro.","Evitar julgamentos.","Criar condições para a reactivação."]'::jsonb,
    'Confirmar o interesse em retomar e definir uma primeira acção.'
  ),
  (
    'Reconhecimento do desempenho',
    'Fidelização / Desenvolvimento',
    'Valorizar parceiros activos e estimular o crescimento comercial.',
    'WhatsApp',
    'Após uma conquista importante, uma sequência de vendas ou uma demonstração de consistência.',
    'Olá, [nome]!

Queremos reconhecer o teu empenho e a forma como tens desenvolvido a tua actividade no Clube de Parceiros Dona Flores.

Mais do que os resultados alcançados, valorizamos também a tua iniciativa, dedicação e vontade de continuar a aprender e melhorar.

O próximo desafio é consolidar o que já construíste, melhorar as tuas abordagens e desenvolver novas oportunidades comerciais.

Continua a avançar. O teu crescimento também contribui para o fortalecimento do Clube.',
    '["Reconhecimento do desempenho.","Valorização da consistência.","Desenvolvimento de competências.","Incentivo à continuidade comercial."]'::jsonb,
    'Definir com o parceiro um novo objectivo comercial e uma competência a desenvolver.'
  )
)
INSERT INTO public.scripts (
  workspace_id,
  title,
  category,
  objective,
  channel,
  usage_context,
  message,
  arguments_list,
  recommended_next_step,
  version,
  usage_count,
  success_count,
  archived,
  created_at,
  updated_at
)
SELECT
  w.id,
  b.title,
  b.category,
  b.objective,
  b.channel,
  b.usage_context,
  b.message,
  b.arguments_list,
  b.recommended_next_step,
  1,
  0,
  0,
  false,
  now(),
  now()
FROM public.workspaces w
CROSS JOIN bank b
WHERE NOT EXISTS (
  SELECT 1
  FROM public.scripts s
  WHERE s.workspace_id = w.id
    AND s.title = b.title
);
