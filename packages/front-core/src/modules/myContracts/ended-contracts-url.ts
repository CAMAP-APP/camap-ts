const PAGE_PARAM = 'endedPage';
const ALL_PARAM = 'endedAll';

/** Ce qui est affiché dans la liste des contrats terminés */
export interface EndedContractsView {
  page: number;
  onlyUnbalanced: boolean;
}

/** Affichage gardé dans l'adresse de la page : on le retrouve en revenant des paiements. null si la liste était repliée. */
export const readEndedContractsView = (): EndedContractsView | null => {
  const params = new URLSearchParams(window.location.search);
  const pageNumber = Number(params.get(PAGE_PARAM));
  if (!Number.isInteger(pageNumber) || pageNumber < 1) return null;
  return { page: pageNumber - 1, onlyUnbalanced: !params.has(ALL_PARAM) };
};

export const saveEndedContractsView = (view: EndedContractsView | null): void => {
  const url = new URL(window.location.href);
  url.searchParams.delete(PAGE_PARAM);
  url.searchParams.delete(ALL_PARAM);
  if (view) url.searchParams.set(PAGE_PARAM, String(view.page + 1));
  if (view && !view.onlyUnbalanced) url.searchParams.set(ALL_PARAM, '1');
  window.history.replaceState(window.history.state, '', url);
};
