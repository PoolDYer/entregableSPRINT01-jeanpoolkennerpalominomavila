import 'reflect-metadata';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder,SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { completarDocumento } from './infra/documentar';

export async function iniciar(){
  const app=await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  app.use(helmet());
  app.enableCors({origin:[process.env.WEB_URL??'http://localhost:5173',process.env.PUBLIC_URL??'http://localhost:3200'],exposedHeaders:['Content-Disposition']});
  app.setGlobalPrefix('api/v1');
  const config=new DocumentBuilder().setTitle('SIFITUR Huamanga').setDescription('API institucional y consulta ciudadana de fiscalización turística').setVersion('0.2.0').addBearerAuth().build();
  SwaggerModule.setup('docs',app,completarDocumento(SwaggerModule.createDocument(app,config)),{customSiteTitle:'Contrato de SIFITUR'});
  await app.listen(Number(process.env.PORT??3400),process.env.HOST??'127.0.0.1');
  return app;
}
/* istanbul ignore next: exercised by the executable entrypoint, not by module-level tests. */
if(require.main===module) iniciar().catch(e=>{console.error('No se pudo iniciar SIFITUR',e.message);process.exitCode=1;});
