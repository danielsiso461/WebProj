import { runRefresh } from './fetch-academic-courses.mjs';

await runRefresh('softwareEngineering', process.argv.slice(2));
