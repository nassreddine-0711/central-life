/** Lo que gastas en un día normal sin entreno: tu base × 1,3 (andar, la uni, el metro…). */
export const dailySpend = (bmr: number) => Math.round(bmr * 1.3);

/** Lo que puedes comer hoy para perder grasa: gasto normal + entreno − déficit.
 *  Nunca por debajo de tu base: comer menos que eso no ayuda. */
export const fatLossLimit = (bmr: number, burned: number, deficit: number) =>
  Math.max(bmr, dailySpend(bmr) + burned - deficit);
