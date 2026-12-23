// Native module imports cache successful evaluation. Do not hold a rejected
// promise ourselves; a subsequent action may retry a transient load failure.
export const loadImporters=()=>import('./importers.js');
export const loadWaderCsv=()=>import('./wader-csv.js');
export async function extractPDF(...args){return (await loadImporters()).extractPDF(...args);}
export async function extractImage(...args){return (await loadImporters()).extractImage(...args);}
export async function asDataURL(...args){return (await loadImporters()).asDataURL(...args);}
