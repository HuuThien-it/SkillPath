import assert from 'node:assert/strict';

const origin=process.env.SKILLPATH_FULL_AUDIT_QA_API ?? 'http://127.0.0.1:18092/api';
assert.ok(['http://127.0.0.1:18092/api','http://127.0.0.1:18095/api','http://127.0.0.1:18097/api'].includes(origin));
export async function request(path,token,method='GET',value) {
  const headers=token?{authorization:'Bearer '+token}:{};
  const multipart=value instanceof FormData;
  if (value!==undefined&&!multipart) headers['content-type']='application/json';
  const response=await fetch(origin+path,{method,headers,
    body:multipart?value:JSON.stringify(value),signal:AbortSignal.timeout(8000)});
  const text=await response.text();
  return {status:response.status, data:text&&response.headers.get('content-type')?.includes('json')?JSON.parse(text):text};
}
export async function expect(status,path,...args) {
  const result=await request(path,...args);
  assert.equal(result.status,status,path+' HTTP '+result.status);
  return result.data;
}
export async function login(username,password) {
  assert.ok(password,'Set the QA account password');
  return (await expect(200,'/auth/login',null,'POST',{username,password})).token;
}
