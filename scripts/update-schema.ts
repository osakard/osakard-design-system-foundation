/**
 * Downloads the official DTCG 2025.10 JSON Schema into `schemas/`, byte for byte, so validation
 * runs offline and every change to the schema shows up in a diff.
 */
import { writeFileSync } from 'node:fs';

const SOURCE = 'https://www.designtokens.org/schemas/2025.10/format.json';
const TARGET = new URL('../schemas/dtcg/2025.10/format.json', import.meta.url);

const response = await fetch(SOURCE);
if (!response.ok) throw new Error(`${SOURCE} answered ${response.status}`);
const body = await response.text();
JSON.parse(body);
writeFileSync(TARGET, body);
console.log(`Saved ${SOURCE}`);
