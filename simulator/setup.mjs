import {cp,mkdir} from 'node:fs/promises';await mkdir('vendor',{recursive:true});await cp('node_modules/three','vendor/three',{recursive:true});console.log('Three.js installed locally.');
