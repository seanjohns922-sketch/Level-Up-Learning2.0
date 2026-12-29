/** Wording rules shared by the "Show me why" audits: the sheet only offers Next, so no line may ask for a retry. */
export const RETRY = /\btry\b|\bonce more\b|\bone more time\b|\badjust your\b|\badd or remove\b|\bagain\b/i;
/** "Again" that is content, not an instruction to retry. */
export const CONTENT_AGAIN = /(the week )?starts again at Monday|Monday begins again/gi;
/** Never "cyan" in child-facing text (say "blue"); the Level 1 "cyan-gem" token id is not text. */
export const saysCyan = (text: string) => /cyan/i.test(text.replace(/"cyan-gem"/g, ""));
