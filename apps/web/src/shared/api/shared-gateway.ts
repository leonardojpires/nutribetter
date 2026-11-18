export class ApiError extends Error {
  constructor(readonly status: number, technicalMessage: string) {
    super(userMessage(status, technicalMessage));
  }
}

function userMessage(status: number, message: string) {
  if (/já respondeu|ja respondeu/i.test(message)) return 'Já respondeste ao questionário.';
  if (/email ou palavra-passe inválidos/i.test(message)) return 'O email ou a palavra-passe não estão corretos.';
  if (/já existe uma conta/i.test(message)) return 'Já existe uma conta com este email.';
  if (/acesso reservado/i.test(message)) return 'Esta área está disponível apenas para o nutricionista.';
  if (/acompanhamento requer uma consulta concluída/i.test(message)) return 'Escolhe uma consulta concluída para este acompanhamento.';
  if (/horário já não está disponível/i.test(message)) return 'Este horário já não está disponível. Escolhe outro, por favor.';
  if (/consulta marcada nesse horário|disponibilidade nesse período/i.test(message)) return 'Este horário coincide com uma consulta ou outra disponibilidade. Escolhe outro horário.';
  if (status === 400) return 'Verifica os dados introduzidos e tenta novamente.';
  if (status === 401) return 'A tua sessão terminou. Inicia sessão novamente.';
  if (status === 403) return 'Não foi possível concluir esta ação. Atualiza a página e tenta novamente.';
  if (status === 404) return 'Não foi possível encontrar esta informação.';
  if (status === 409) return 'Esta informação já existe ou foi alterada. Atualiza a página e tenta novamente.';
  if (status === 410) return 'Esta prévia expirou. Gera uma nova para continuar.';
  if (status === 429) return 'Há muitos pedidos neste momento. Tenta novamente daqui a pouco.';
  if (status >= 500) return 'Ocorreu um problema ao processar o pedido. Tenta novamente mais tarde.';
  return 'Não foi possível concluir esta ação. Tenta novamente.';
}

const apiOrigin = (import.meta.env.VITE_API_ORIGIN?.trim() ?? '')
  .replace(/\/$/, '')
  .replace(/\/api$/i, '');

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${apiOrigin}/api/${path}`, { ...init, credentials: 'include', cache: 'no-store' });
  } catch {
    throw new ApiError(0, 'network_error');
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response.status, typeof data?.message === 'string' ? data.message : 'request_failed');
  if (data === null) throw new ApiError(response.status, 'invalid_response');
  return data as T;
}

export function jsonRequest(method: 'POST' | 'PUT', body: unknown): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}
