import * as THREE from 'three';
import {art} from './native-art-data.js';

// Source-derived vector ink only; the original photographs are never loaded.
export function texture(id, side) {
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
  const q=canvas.getContext('2d');q.scale(512,512);
  const silver=q.createLinearGradient(0,0,1,1);
  silver.addColorStop(0,'#626a6c');silver.addColorStop(.45,'#4d5557');silver.addColorStop(1,'#687073');
  q.fillStyle=silver;q.fillRect(0,0,1,1);
  // The back mesh uses a Y-axis half-turn, hence its horizontal UV reflection.
  if(side<0){q.translate(1,0);q.scale(-1,1);}
  for(const path of art.tiles[String(id)][side>0?'front':'reverse']) {
    q.beginPath();
    for(const ring of [path.points,...(path.holes??[])]) {
      if(!ring.length)continue;
      q.moveTo(...ring[0]);for(const p of ring.slice(1))q.lineTo(...p);q.closePath();
    }
    q.fillStyle=path.color;q.fill('evenodd');
  }
  q.setTransform(512,0,0,512,0,0);
  q.strokeStyle='#99a0a1';q.lineWidth=.006;q.strokeRect(.004,.004,.992,.992);
  q.strokeStyle='#3d4547';q.lineWidth=.005;q.strokeRect(.012,.012,.976,.976);
  const result=new THREE.CanvasTexture(canvas);result.colorSpace=THREE.SRGBColorSpace;
  return result;
}
