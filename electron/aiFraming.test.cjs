const {test} = require('node:test');
const assert = require('node:assert/strict');
const {chat} = require('./aiChat.cjs');

test('vision request sends one JPEG and keeps the employee instructions for both message formats',async()=>{
  for (const provider of ['openai','claude']) {
    const image = 'data:image/jpeg;base64,YWJj';
    const response = await chat({provider,model:'vision-test',apiKey:'fixture',system:'frame',image,
      messages:[{role:'user',content:'move up'}]}, async (_url,request)=>{
      const body = JSON.parse(request.body);
      const parts = body.messages.at(-1).content;
      assert.equal(parts.length,2);
      assert.equal(parts[0].text,'move up');
      if (provider==='claude') {
        assert.equal(body.system,'frame');
        assert.deepEqual(parts[1].source,{type:'base64',media_type:'image/jpeg',data:'YWJj'});
        return Response.json({content:[{type:'text',text:'ok'}]});
      }
      assert.deepEqual(body.messages[0],{role:'system',content:'frame'});
      assert.equal(parts[1].image_url.url,image);
      return Response.json({choices:[{message:{content:'ok'}}]});
    });
    assert.equal(response.content,'ok');
  }
});
