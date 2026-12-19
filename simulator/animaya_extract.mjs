import {pathToFileURL} from 'node:url';
import {registerHooks} from 'node:module';
import {deflateSync} from 'node:zlib';
import path from 'node:path';

const source=pathToFileURL(path.resolve(process.argv[2],'src/cacheReader')+path.sep);
// These decoder calls receive their skeleton bytes directly from the Python exporter.
registerHooks({resolve(specifier,context,next){
 if(specifier.endsWith('/IndexType.js')&&context.parentURL?.startsWith(source.href)){
  return {url:'data:text/javascript,export default {FRAMEMAPS:{id:1}}',shortCircuit:true};
 }
 return next(specifier,context);
}});
const load=file=>import(new URL(file,source));
await load('helpers/DataView.js');
const {default:AnimayaLoader}=await load('loaders/AnimayaLoader.js');
const {default:FramemapLoader}=await load('loaders/FramemapLoader.js');
let input='';
for await(const chunk of process.stdin)input+=chunk;
const bytes=hex=>Uint8Array.from(Buffer.from(hex,'hex'));
const output={};
for(const [id,{animation,skeleton,start,end}] of Object.entries(JSON.parse(input))){
 const frameMap=new FramemapLoader().load(bytes(skeleton),0);
 const sourceAnimation=await new AnimayaLoader().load(bytes(animation),Number(id),{
  getFile:async()=>({def:frameMap}),
 },{});
 const bones=frameMap.animayaSkeleton.getAllBones();
 const alphaLabels=frameMap.types.flatMap((type,index)=>type===5&&sourceAnimation.field1258[index]?.[0]?[index]:[]);
 const stride=bones.length*12+alphaLabels.length;
 const data=new Float32Array(stride*(end-start));
 let offset=0;
 for(let time=start;time<end;time++){
  bones.forEach((bone,index)=>sourceAnimation.method727(time,bone,index,sourceAnimation.field1257));
  for(const bone of bones){
   const {matrixVals:matrix}=bone.method687(sourceAnimation.field1257);
   for(const index of [0,4,8,12,1,5,9,13,2,6,10,14])data[offset++]=matrix[index];
  }
  for(const index of alphaLabels)data[offset++]=sourceAnimation.field1258[index][0].method699(time)*255;
 }
 output[id]={bones:bones.length,alpha:alphaLabels.map(index=>frameMap.frameMaps[index]),data:deflateSync(Buffer.from(data.buffer)).toString('base64')};
}
process.stdout.write(JSON.stringify(output));
