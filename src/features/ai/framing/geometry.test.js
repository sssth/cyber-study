import test from 'node:test';
import assert from 'node:assert/strict';
import {cropFromReply} from './geometry.js';
test('portrait photo at default zoom can only move vertically in a landscape frame',()=>{
  const crop = cropFromReply({centerX:0.1,centerY:1,zoom:1},2/3,1.5);
  assert.equal(crop.width,100);
  assert.equal(crop.left,0);
  assert.equal(crop.top+crop.height,100);
  assert.ok(Math.abs(crop.width/crop.height*2/3-1.5)<1e-9);
});
test('framer accepts a skip and rejects invalid coordinates or extra fields',()=>{
  assert.equal(cropFromReply({skip:'subject_not_found'},1,1),null);
  for (const reply of [{zoom:0},{centerX:1,centerY:-1,zoom:1},{centerX:0,centerY:0,zoom:5},{centerX:0,centerY:0,zoom:1,text:'ok'}])
    assert.throws(()=>cropFromReply(reply,1,1));
});
