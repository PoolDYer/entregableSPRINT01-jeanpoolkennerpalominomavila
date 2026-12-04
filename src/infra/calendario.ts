const lima = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' });

export function diaLima(ahora = new Date()): string {
  const datos = Object.fromEntries(lima.formatToParts(ahora).map(({ type, value }) => [type, value]));
  return [datos.year, datos.month, datos.day].join('-');
}

export function sumarDias(dia: string, dias: number): string {
  const fecha = new Date(dia + 'T00:00:00Z');
  fecha.setUTCDate(fecha.getUTCDate() + dias);
  return fecha.toISOString().slice(0, 10);
}
