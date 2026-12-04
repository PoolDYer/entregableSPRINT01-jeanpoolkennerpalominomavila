import './estilos.css';

export const metadata={title:'SIFITUR Huamanga',description:'Consulta del padrón de prestadores turísticos de Huamanga'};
import {consola} from './directorio.js';

export default function Layout({children}){
  return <html lang="es"><body>
    <a className="salto" href="#contenido">Ir al contenido</a>
    <header className="cabecera"><div className="marco barra">
      <a className="marca" href="/">SIFITUR <small>DIRCETUR AYACUCHO</small></a>
      <nav aria-label="Navegación principal"><a href="/directorio">Consulta pública</a><a href="/#verificar">Verificar QR</a><a href={consola}>Portal del prestador</a></nav>
      <a className="boton" href={consola}>Iniciar sesión</a>
    </div></header>
    <div className="franja"><div className="marco">Registro provincial de prestadores turísticos · Huamanga</div></div>
    <main id="contenido" className="marco">{children}</main>
    <footer><div className="marco pie"><div><strong>DIRCETUR Ayacucho</strong><p>Consulta pública de prestadores turísticos de Huamanga.</p></div><nav aria-label="Enlaces de interés"><a href="/directorio">Directorio</a><a href="/#verificar">Verificar QR</a><a href={consola}>Acceso institucional</a></nav></div></footer>
  </body></html>;
}
