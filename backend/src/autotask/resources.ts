import type { AutotaskResource } from "shared";
import { queryAll, type QueryFilter } from "./client.js";
import { config } from "../config.js";

export async function fetchTechnicalResourceIds(): Promise<number[]> {
  if (config.technicalResourceIds.length > 0) {
    return config.technicalResourceIds;
  }
  const resources = await fetchActiveResources();
  return resources.map((r) => r.id);
}

export async function fetchActiveResources(): Promise<AutotaskResource[]> {
  const filter: QueryFilter[] = [
    { op: "eq", field: "isActive", value: true },
  ];
  return queryAll<AutotaskResource>("Resources", filter);
}
