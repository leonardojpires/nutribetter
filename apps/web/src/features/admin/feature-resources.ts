import type { Resource } from '../../shared/api/shared-admin';

export interface Field {
  key: string;
  label: string;
  type?: 'email' | 'number' | 'datetime-local' | 'textarea' | 'answers' | 'checkbox';
  options?: ReadonlyArray<readonly [string, string]>;
  optional?: boolean;
  max?: number;
}

const contact: Field[] = [
  { key: 'name', label: 'Nome', max: 150 },
  { key: 'email', label: 'Email', type: 'email', max: 255 },
];
const notes: Field = { key: 'notes', label: 'Notas', type: 'textarea', max: 10000 };

export const sections: Record<Resource, { label: string; description: string; fields: Field[] }> = {
  appointments: {
    label: 'Consultas', description: 'Marca consultas e acompanha o estado de cada reserva.',
    fields: [
      { key: 'clientId', label: 'Cliente', type: 'number' },
      { key: 'scheduledAt', label: 'Data e hora', type: 'datetime-local' },
      { key: 'status', label: 'Estado', options: [
        ['PENDING', 'Pendente'], ['CONFIRMED', 'Confirmada'], ['COMPLETED', 'Concluída'], ['REJECTED', 'Rejeitada'],
      ] },
      { ...notes, optional: true },
      { key: 'rejectionReason', label: 'Motivo da rejeição', type: 'textarea', optional: true, max: 1000 },
    ],
  },
  availability: {
    label: 'Disponibilidade', description: 'Define os períodos em que estás disponível para consultas.',
    fields: [
      { key: 'startsAt', label: 'Início', type: 'datetime-local' },
      { key: 'endsAt', label: 'Fim', type: 'datetime-local' },
    ],
  },
  clients: { label: 'Clientes', description: 'Consulta os contactos dos clientes com consultas contigo.', fields: contact },
  'follow-ups': {
    label: 'Acompanhamentos', description: 'Regista notas associadas a consultas concluídas.',
    fields: [{ key: 'appointmentId', label: 'Consulta', type: 'number' }, notes],
  },
  leads: {
    label: 'Leads', description: 'Consulta os contactos e atualiza o estado de conversão.',
    fields: [
      ...contact,
      { key: 'status', label: 'Estado', options: [['NEW', 'Novo'], ['CONTACTED', 'Contactado'], ['CONVERTED', 'Convertido']] },
      { key: 'marketingConsent', label: 'Consentimento de marketing', type: 'checkbox' },
    ],
  },
  'lead-assessments': {
    label: 'Avaliações', description: 'Consulta as respostas e os relatórios associados a cada lead.',
    fields: [
      { key: 'leadId', label: 'Contacto', type: 'number' },
      { key: 'answers', label: 'Respostas ao questionário', type: 'answers' },
      { key: 'aiReport', label: 'Relatório educativo', type: 'textarea', optional: true, max: 20000 },
    ],
  },
};
