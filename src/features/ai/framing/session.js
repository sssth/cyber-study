import { parseStructuredReply } from '../../../../electron/ai/structuredReply.mjs';
import prompt from './prompt.txt?raw';
import {cropFromReply} from './geometry.js';
import {preview,writeCrop} from './pictures.js';

let latest = null, busy = false;
const listeners = new Set();
export const subscribe = fn => { listeners.add(fn); return ()=>listeners.delete(fn); };
export const history = () => latest;
export const isBusy = () => busy;
function publish() { if (latest) latest = {...latest}; listeners.forEach(fn=>fn()); }

let restored;
export function restoreHistory() {
  restored ??= Promise.resolve(window.cyberStudy?.ai?.framingHistory?.()).then(saved=>{
    if (saved) {latest=saved;publish();}
  }).catch(error=>{restored=null;throw error;});
  return restored;
}
async function finish(batch) {
  try { await window.cyberStudy?.ai?.framingFinished?.(batch); }
  finally {busy=false;publish();}
}
async function process(batch,items) {
  busy = true;
  publish();
  try {
    await window.cyberStudy?.ai?.framingActive?.(batch);
    for (const item of items) {
      try {
        const pic = item.pic;
        const {image,imageWidth,imageHeight} = await preview(pic);
        const aspect = imageWidth/imageHeight, ratio = pic.targetAspect[0]/pic.targetAspect[1];
        const full = cropFromReply({centerX:0.5,centerY:0.5,zoom:1},aspect,ratio);
        const crop = pic.before ?? full;
        const content = JSON.stringify({request:batch.request,purpose:pic.purpose,imageWidth,imageHeight,
          targetAspect:pic.targetAspect,currentCrop:{...crop,zoom:full.width/crop.width}});
        const reply = await window.cyberStudy.ai.chatCurrent({employee:'framing',system:prompt,image,messages:[{role:'user',content}]});
        const next = cropFromReply(parseStructuredReply(reply.content),aspect,ratio);
        if (next) {
          await writeCrop(pic,pic.before,next);
          item.after = next;
          item.state = 'applied';
        } else item.state = 'skipped';
        item.error = '';
      } catch (error) { item.state = 'failed'; item.error = error.message; }
      publish();
    }
  } finally { await finish(batch); }
}

export async function clearHistory() {
  if (busy) return;
  busy=true;publish();
  try { await window.cyberStudy?.ai?.framingFinished?.(null);latest=null; }
  finally {busy=false;publish();}
}
export function send(request,pictures) {
  if (busy || !pictures.length || !request.trim()) return;
  const batch = {request,id:crypto.randomUUID(),items:pictures.map(pic=>({pic,state:'pending'}))};
  latest = batch;
  return process(batch,batch.items);
}
export async function replay(batch,undo) {
  if (busy) return;
  busy = true;
  publish();
  try {
    await window.cyberStudy?.ai?.framingActive?.();
    for (const item of batch.items.filter(i=>i.state===(undo?'applied':'undone'))) {
      try {
        await writeCrop(item.pic,undo?item.after:item.pic.before,undo?item.pic.before??null:item.after);
        item.state = undo?'undone':'applied';
        item.error = '';
      } catch (error) { item.error = error.message; }
    }
  } finally { await finish(batch); }
}
