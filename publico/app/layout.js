import './estilos.css';
import {consola} from './directorio.js';

export const metadata={
  title:'SIFITUR Huamanga - DIRCETUR Ayacucho',
  description:'Consulta oficial de prestadores turísticos autorizados y verificación QR en la provincia de Huamanga.',
  icons:{
    icon:[{url:'/dircetur-ayacucho.png',type:'image/png'}],
    apple:'/dircetur-ayacucho.png',
  },
};

export default function Layout({children}){
  return <html lang="es">
    <body>
      <a className="salto" href="#contenido">Ir al contenido</a>
      <header className="cabecera">
        <div className="marco barra">
          <a className="marca" href="/">
            <img className="marca-logo" src="/dircetur-ayacucho-dark.png" alt="Logo DIRCETUR Ayacucho" />
            <span className="marca-texto">
              <strong>SIFITUR</strong>
              <small>DIRCETUR Ayacucho</small>
            </span>
          </a>
          <nav className="nav-pildoras" aria-label="Navegación principal">
            <a href="/directorio">Consulta pública</a>
            <a href="/#verificar">Verificar QR</a>
            <a href={consola}>Portal del prestador</a>
            <a href={consola}>Acceso institucional</a>
          </nav>
          <a className="boton-dorado" href={consola}>Iniciar sesión</a>
        </div>
      </header>
      <div className="franja-garantia">
        <div className="marco franja-garantia-inner">
          <div className="franja-garantia-msg">
            <span className="icono-ms" aria-hidden="true">verified_user</span>
            <p><strong>Garantía DIRCETUR:</strong> Registro Oficial Provincial y Control Operativo Ley N° 29408.</p>
          </div>
          <a href="/directorio">Estado del Padrón Huamanga</a>
        </div>
      </div>
      <main id="contenido">{children}</main>
      <footer className="pie-oscuro">
        <div className="marco">
          <div className="pie-grid">
            <div>
              <div className="pie-marca">
                <img src="/dircetur-ayacucho-dark.png" alt="Logo DIRCETUR Ayacucho" />
              </div>
              <h3>DIRCETUR Ayacucho</h3>
              <p>Dirección Regional de Comercio Exterior y Turismo de Ayacucho. Sistema Integrado de Fiscalización y Registro de Prestadores Turísticos de Huamanga.</p>
            </div>
            <div>
              <h3>Atención al Ciudadano</h3>
              <ul>
                <li>Lun - Vie: 08:00 - 16:30 hrs</li>
                <li>Jr. Asamblea 138, Plaza Mayor de Ayacucho</li>
                <li>Central: (066) 31-2548</li>
              </ul>
            </div>
            <div>
              <h3>Canal Ético y Transparencia</h3>
              <ul>
                <li>Denuncias sobre servicios irregulares o clandestinos.</li>
                <li><a href="mailto:anticorrupcion@dirceturayacucho.gob.pe">anticorrupcion@dirceturayacucho.gob.pe</a></li>
                <li>POLTUR Ayacucho: (066) 31-2480</li>
              </ul>
            </div>
            <div>
              <h3>Marco Legal y Enlaces</h3>
              <ul>
                <li><a href="/directorio">Directorio provincial</a></li>
                <li><a href="/#verificar">Verificar código QR</a></li>
                <li><a href={consola}>Acceso institucional</a></li>
                <li>Ley N° 29408 y Ley N° 29733</li>
              </ul>
            </div>
          </div>
          <div className="pie-base">
            <span>© 2025 Gobierno Regional de Ayacucho - DIRCETUR. Todos los derechos reservados.</span>
            <span>Padrón público sujeto a auditoría institucional</span>
          </div>
        </div>
      </footer>
    </body>
  </html>;
}
