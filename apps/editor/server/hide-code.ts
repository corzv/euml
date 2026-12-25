/** El asunto de los correos de acceso lleva el código. El panel nunca lo muestra, ni caducado. */
export const hideCode = (s: unknown) => (typeof s === 'string' ? s.replace(/\b\d{6}\b/g, '••••••') : null);
