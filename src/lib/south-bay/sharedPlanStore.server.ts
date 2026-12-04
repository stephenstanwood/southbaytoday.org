import { get, put } from "@vercel/blob";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import published from "../../data/south-bay/shared-plans.json";

// The newsletter and social publisher commit their plans. Reader shares get
// individual immutable keys, so concurrent writes never replace another plan.
export const publishedPlans: Record<string, Record<string, any>> = published;
const localDir = join(process.cwd(), ".astro", "reader-plans");
const token = process.env.BLOB_READ_WRITE_TOKEN || import.meta.env.BLOB_READ_WRITE_TOKEN;

export async function saveReaderPlan(id: string, plan: object) {
  const json = JSON.stringify(plan);
  if (import.meta.env.DEV && !token) {
    await mkdir(localDir, { recursive: true });
    await writeFile(join(localDir, id + ".json"), json, { flag: "wx" });
    return;
  }
  await put(`reader-plans/${id}.json`, json, {
    token, access: "public", contentType: "application/json", addRandomSuffix: false,
    allowOverwrite: false,
  });
}

export async function readSharedPlan(id: string): Promise<Record<string, any> | null> {
  if (Object.hasOwn(publishedPlans, id)) return publishedPlans[id];
  if (!/^[a-f0-9]{16}$/.test(id)) return null;
  if (import.meta.env.DEV && !token) {
    try {
      return JSON.parse(await readFile(join(localDir, id + ".json"), "utf8"));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }
  const blob = await get(`reader-plans/${id}.json`, { token, access: "public" });
  if (!blob) return null;
  if (blob.statusCode !== 200) throw new Error("Unexpected shared-plan storage response");
  return new Response(blob.stream).json();
}
