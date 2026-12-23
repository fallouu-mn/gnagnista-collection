/** Assemble des classes en ignorant ce qui est vide. */
export const classes = (...c: (string | false | null | undefined)[]): string => c.filter(Boolean).join(' ');
