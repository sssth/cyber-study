import {loadSpaceData, saveContentData} from '../../../data/spaceStorage.js';
import {bookCoverAssets} from '../../library/bookCover.js';

import {orderType,readOrderState} from '../../../data/contentOrder.js';
import {neteasePlaylistTracks} from '../../music/musicCollection.js';

function playlistArt(id,row,tracks) {
  const members = tracks.filter(t=>!t.deletedAt && t.playlists?.some(p=>p.id===id));
  const list = row ?? members[0]?.playlists.find(p=>p.id===id);
  if (!list || art(list)) return list;
  const sorted = id.startsWith('netease:') || list.memberOrder
    ? neteasePlaylistTracks(members,id) : orderType(members,'music',readOrderState());
  return {...list,fallbackCover:sorted.find(t=>t.cover)?.cover};
}

const kinds = {
  diary:['diary', [4,3], '日记照片'],
  movie:['movies', [2,3], '电影海报'],
  playlist:['playlists', [1,1], '歌单封面'],
  music:['music', [1,1], '曲目封面'],
  book:[null, [7,10], '书籍封面'],
  memory_point:[null, [3,2], '地球仪记忆点照片']
};
const photos = row => row.photos ?? [row.photo].filter(Boolean);
const art = row => row.coverAssetId || row.cover || row.fallbackCover;
const sameCrop = (a,b) => ['left','top','width','height'].every(k=>a?.[k]===b?.[k]);

export async function picturesFor(entities) {
  const pictures = [];
  const collections = new Map();
  let points, tracks;
  for (const entity of entities) {
    const {type,id} = entity;
    if (!Object.hasOwn(kinds,type)) continue;
    const [collection,targetAspect,purpose] = kinds[type];
    let row = entity.record ?? entity;
    if (collection) {
      if (!collections.has(collection)) collections.set(collection,new Map(loadSpaceData(collection,[]).map(r=>[r.id,r])));
      row = collections.get(collection).get(id);
      if (type === 'playlist') {
        tracks ??= loadSpaceData('music',[]);
        row = playlistArt(id,row,tracks);
      }
    } else if (type === 'memory_point') {
      if (!points) {
        const result = await window.cyberStudy.globe('list');
        if (result.error) throw Error(result.error);
        points = new Map(result.photos.map(r=>[r.id,r]));
      }
      row = points.get(id);
    }
    if (!row || row.deletedAt) continue;
    const base = {type,id,collection,targetAspect,purpose};
    if (type === 'book') {
      const cover = await bookCoverAssets.get('book:'+id);
      const asset = cover.imageAssetIds?.at(-1);
      if (asset || row.cover) pictures.push({...base,asset,src:row.cover,before:cover.photoCrop});
    } else if (type === 'diary') {
      photos(row).forEach((src,index)=>{
        if (src) pictures.push({...base,index,src,before:row.photoCrops?.[index]});
      });
    } else {
      const src = type === 'memory_point' ? row.photo : type === 'movie' ? row.poster : art(row);
      if (src && !row.local) pictures.push({...base,src,asset:row.coverAssetId,hash:row.hash,before:row.photoCrop});
    }
  }
  return pictures;
}

export async function preview(pic) {
  let src = pic.src, owned;
  if (pic.asset) {
    const asset = await bookCoverAssets.asset(pic.asset);
    if (!asset?.blob) throw Error('找不到图片');
    owned = src = URL.createObjectURL(asset.blob);
  } else if (pic.type === 'movie' && /^https?:\/\//.test(src) && /(^|\.)(doubanio\.com|douban\.com)$/.test(new URL(src).hostname)) {
    src = await window.cyberStudy.cacheMoviePoster(src) || src;
  }
  if (/^study-(memory|poster):/.test(src)) {
    const bytes = await window.cyberStudy.ai.framingPreview(src);
    owned = src = URL.createObjectURL(new Blob([bytes]));
  }
  try {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.referrerPolicy = 'no-referrer';
    image.src = src;
    await image.decode();
    const imageWidth = image.naturalWidth, imageHeight = image.naturalHeight;
    const scale = Math.min(1, 1536/Math.max(imageWidth,imageHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1,Math.round(imageWidth*scale));
    canvas.height = Math.max(1,Math.round(imageHeight*scale));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    return {imageWidth,imageHeight,image:canvas.toDataURL('image/jpeg',0.88)};
  } finally { if (owned) URL.revokeObjectURL(owned); }
}

export async function writeCrop(pic, expected, crop) {
  const {type,id,collection,index} = pic;
  if (type === 'book') {
    await bookCoverAssets.setCrop('book:'+id,pic.asset,expected,crop);
    window.dispatchEvent(new Event('cyber-content-changed'));
    return;
  }
  if (type === 'memory_point') {
    const result = await window.cyberStudy.globe('crop',{id,hash:pic.hash,expected,crop});
    if (result.error) throw Error(result.error);
    window.dispatchEvent(new CustomEvent('cyber-bulk-globe',{detail:result}));
    return;
  }
  const rows = loadSpaceData(collection,[]);
  let row = rows.find(item=>item.id===id);
  let displayed = row;
  if (type === 'playlist') {
    displayed = playlistArt(id,row,loadSpaceData('music',[]));
    if (!row && displayed) {
      const {fallbackCover,...membership} = displayed;
      row = {...membership,id};
      rows.push(row);
    }
  }
  if (!row || row.deletedAt) throw Error('实体已变更');
  const diary = type === 'diary';
  const source = diary ? photos(row)[index] : type === 'movie' ? row.poster : art(displayed);
  if (source !== pic.src || !sameCrop(diary ? row.photoCrops?.[index] : row.photoCrop,expected))
    throw Error('图片或取景已变更');
  if (diary) row.photoCrops = photos(row).map((_,i)=>i===index ? crop : row.photoCrops?.[i] ?? null);
  else row.photoCrop = crop;
  if (!saveContentData(collection,rows)) throw Error('保存失败');
  window.dispatchEvent(new CustomEvent('cyber-bulk-updated',{detail:collection}));
}
