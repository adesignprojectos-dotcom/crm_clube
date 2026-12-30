type PartnerApproachInput = {
  contactName: string;
  memberName: string;
};

export const AUTO_CONTACTED_PARTNER_SUBJECT = 'Primeiro contacto com parceiro';
export const AUTO_CONTACTED_PARTNER_CHANNEL = 'WhatsApp';

export function buildPartnerApproachMessage({ contactName, memberName }: PartnerApproachInput): string {
  const firstName = contactName.trim().split(/\s+/)[0] || 'Parceiro';
  const sender = memberName.trim() || 'a nossa equipa';

  return `Olá, ${firstName}! Tudo bem?

O meu nome é *${sender}* e, a partir de agora, serei o responsável por acompanhar a sua jornada como parceiro.

O seu cadastro foi realizado com sucesso e já se encontra *aprovado*! Actualmente, está na etapa *Registrado*.

O próximo passo é participar na nossa formação, agendada para *quarta-feira, 16 de Dezembro, às 21h*. Será um momento importante para conhecer melhor o funcionamento da parceria e preparar-se para iniciar as suas primeiras vendas.

Neste momento, ainda não existem vendas atribuídas ao seu perfil, mas vamos trabalhar para que dê os primeiros passos.

*Tem disponibilidade para conversarmos brevemente sobre esta próxima etapa?*`;
}
