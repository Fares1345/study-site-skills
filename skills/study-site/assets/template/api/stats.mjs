import { readFileSync } from "node:fs";
import { join } from "node:path";
import { statsHandler } from "../server/stats.mjs";
const data = f => JSON.parse(readFileSync(join(process.cwd(), "app/data", f), "utf8"));
export default statsHandler({ questions: data("content.json").questions, folds: (data("course.json").folds || []).map(f => f.id) });
