/** Toujours présent, pour que les lecteurs d'écran annoncent le texte quand il arrive. */
export const MessageErreur = ({ children }: { children?: string }) => <p role="alert" className="mt-3 font-medium text-erreur empty:hidden">{children}</p>;
