export function GET(req) {
  const id = req.nextUrl.searchParams.get('codigo')?.trim();
  // El origen que ve Next detrás del balanceador puede ser el del contenedor.
  const destino = id && id !== '.' && id !== '..' ? '/qr/' + encodeURIComponent(id) : '/#verificar';
  return new Response(null, { status: 307, headers: { Location: destino, 'Cache-Control': 'no-store' } });
}
