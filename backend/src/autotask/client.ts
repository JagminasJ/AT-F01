import { config } from "../config.js";
import type { AutotaskQueryResponse } from "shared";

interface QueryFilter {
  op: string;
  field?: string;
  value?: unknown;
  udf?: boolean;
  items?: QueryFilter[];
}

interface QueryModel {
  filter?: QueryFilter[];
  maxRecords?: number;
  includeFields?: string[];
}

const BASE = `${config.autotask.baseUrl}/V1.0`;

function headers(): Record<string, string> {
  return {
    "Content-Type": "application/json",
    ApiIntegrationCode: config.autotask.integrationCode,
    UserName: config.autotask.user,
    Secret: config.autotask.secret,
  };
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { ...headers(), ...(init?.headers as Record<string, string>) },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Autotask API ${res.status}: ${res.statusText} - ${body}`);
  }
  return res.json() as Promise<T>;
}

export async function queryAll<T>(
  entity: string,
  filter: QueryFilter[],
  includeFields?: string[],
): Promise<T[]> {
  const results: T[] = [];
  let nextUrl: string | null = `${BASE}/${entity}/query`;
  const body: QueryModel = { filter, maxRecords: 500 };
  if (includeFields) body.includeFields = includeFields;

  let isFirst = true;
  while (nextUrl) {
    let data: AutotaskQueryResponse<T>;
    if (isFirst) {
      data = await request<AutotaskQueryResponse<T>>(nextUrl, {
        method: "POST",
        body: JSON.stringify(body),
      });
      isFirst = false;
    } else {
      data = await request<AutotaskQueryResponse<T>>(nextUrl);
    }
    if (data.items) results.push(...data.items);
    nextUrl = data.pageDetails?.nextPageUrl ?? null;
  }
  return results;
}

export async function getChildItems<T>(
  parentEntity: string,
  parentId: number,
  childEntity: string,
): Promise<T[]> {
  const url = `${BASE}/${parentEntity}/${parentId}/${childEntity}`;
  const data = await request<AutotaskQueryResponse<T>>(url);
  return data.items ?? [];
}

export async function getEntityById<T>(
  entity: string,
  id: number,
): Promise<T | null> {
  try {
    const data = await request<{ item: T }>(`${BASE}/${entity}/${id}`);
    return data.item ?? null;
  } catch {
    return null;
  }
}

export { type QueryFilter, type QueryModel };
