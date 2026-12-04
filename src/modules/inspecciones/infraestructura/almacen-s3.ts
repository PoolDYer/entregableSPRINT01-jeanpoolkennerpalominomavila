import { Injectable,Module } from '@nestjs/common';
import { CreateBucketCommand,DeleteObjectCommand,GetObjectCommand,HeadBucketCommand,PutObjectCommand,S3Client } from '@aws-sdk/client-s3';

@Injectable()
export class Objetos {
  private bucket=process.env.S3_BUCKET??'evidencias-sifitur';
  private s3=new S3Client({region:process.env.S3_REGION??'us-east-1',endpoint:process.env.S3_ENDPOINT??'http://127.0.0.1:54566',forcePathStyle:true,
    credentials:{accessKeyId:process.env.S3_ACCESS_KEY??'local',secretAccessKey:process.env.S3_SECRET_KEY??'local'}});
  private listo?:Promise<unknown>;
  preparar(){
    this.listo ??= this.s3.send(new HeadBucketCommand({Bucket:this.bucket})).catch(async ()=>{
      if(process.env.S3_AUTO_CREATE_BUCKET==='false'){
        throw new Error(`No se pudo acceder al bucket S3 "${this.bucket}". Verifica endpoint, región, bucket y permisos de la clave.`);
      }
      try { await this.s3.send(new CreateBucketCommand({Bucket:this.bucket})); }
      catch(e){if(!(e instanceof Error)||e.name!=='BucketAlreadyOwnedByYou') throw e;}
    }).catch(error=>{this.listo=undefined;throw error;});
    return this.listo;
  }
  async guardar(clave:string,bytes:Buffer,mime:string){
    await this.preparar();
    await this.s3.send(new PutObjectCommand({Bucket:this.bucket,Key:clave,Body:bytes,ContentType:mime,ServerSideEncryption:'AES256'}));
  }
  async obtener(clave:string) {
    const objeto=await this.s3.send(new GetObjectCommand({Bucket:this.bucket,Key:clave}));
    return Buffer.from(await objeto.Body!.transformToByteArray());
  }
  async borrar(clave:string){
    await this.s3.send(new DeleteObjectCommand({Bucket:this.bucket,Key:clave}));
  }
}
@Module({providers:[Objetos],exports:[Objetos]})
export class ObjetosModule {}
