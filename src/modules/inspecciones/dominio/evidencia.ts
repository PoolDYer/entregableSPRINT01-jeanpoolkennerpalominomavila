export function archivoValido(tipo:string,mime:string,bytes:Buffer) {
  if(!bytes.length || bytes.length>5*1024*1024) return false;
  const png = mime==='image/png' && bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  const jpeg = mime==='image/jpeg' && bytes.length>3 && bytes[0]===255 && bytes[1]===216 && bytes[2]===255;
  const pdf = mime==='application/pdf' && bytes.subarray(0,5).toString()==='%PDF-';
  if(tipo==='FIRMA') return png;
  if(tipo==='FOTO') return png || jpeg;
  return tipo==='DESCARGO' && (png || jpeg || pdf);
}
