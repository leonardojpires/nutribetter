import { apiRequest, jsonRequest } from './shared-gateway';

export type Resource = 'appointments' | 'clients' | 'follow-ups' | 'availability' | 'leads' | 'lead-assessments';
export type Item = Record<string, unknown> & { id: number };
export interface Page { items: Item[]; nextAfter: number | null }

function path(resource: Resource, id?: number) {
  return `admin/${resource}${id === undefined ? '' : `/${id}`}`;
}

export const adminApi = {
  list: (resource: Resource, after: number, signal: AbortSignal) =>
    apiRequest<Page>(`${path(resource)}?after=${after}`, { signal }),
  read: (resource: Resource, id: number, signal: AbortSignal) =>
    apiRequest<{ item: Item }>(path(resource, id), { signal }),
  save: (resource: Resource, id: number | undefined, fields: Record<string, unknown>) =>
    apiRequest<{ item: Item }>(path(resource, id), jsonRequest(id === undefined ? 'POST' : 'PUT', fields)),
  remove: (resource: Resource, id: number) =>
    apiRequest<void>(path(resource, id), { method: 'DELETE' }),
};
