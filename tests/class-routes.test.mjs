import test from 'node:test';
import assert from 'node:assert/strict';
import {classPageFromPath,classPath,safeReturnTo,authDestination} from '../lib/class-routes.ts';

test('every class menu resolves to a direct URL and back',()=>{
  const routes={dashboard:'/',tasks:'/tasks',modules:'/modules',schedule:'/schedule',lecturers:'/lecturers',cover:'/cover',skem:'/skem','skem-verification':'/skem-verification','skem-monitor':'/skem-monitor',profile:'/profile',admin:'/admin'};
  for(const [page,path] of Object.entries(routes)){
    assert.equal(classPath(page),path);
    assert.equal(classPageFromPath(path),page);
  }
  assert.equal(classPageFromPath('/skem/'),'skem');
  for(const path of ['/unknown','/tasks/123','/api/class','/login','/constructor','/toString'])assert.equal(classPageFromPath(path),null);
});

test('return destinations only permit existing class sections',()=>{
  assert.equal(safeReturnTo('/skem'),'/skem');
  assert.equal(safeReturnTo('/tasks/'),'/tasks');
  for(const value of [undefined,null,[],['/skem'],'https://example.com','//example.com','/\\example.com','javascript:alert(1)','/login','/api/class','/%2fexample.com','/tasks?next=https://example.com']){
    assert.equal(safeReturnTo(value),'/');
  }
});

test('login and mandatory password change retain the original class destination',()=>{
  assert.equal(authDestination('/login','/skem'),'/login?next=%2Fskem');
  assert.equal(authDestination('/change-password','/skem'),'/change-password?next=%2Fskem');
  assert.equal(authDestination('/login','/'),'/login');
  assert.equal(authDestination('/login','https://example.com'),'/login');
});
