import { NextResponse } from 'next/server';
export function GET(req){
  const id=req.nextUrl.searchParams.get('codigo')??'';
  return NextResponse.redirect(new URL('/qr/'+encodeURIComponent(id),req.url));
}
