import test from 'node:test';
import assert from 'node:assert/strict';
import {shouldShowWelcome,renderWelcome} from '../public/ui/welcome.js';
test('first arrival sees sign-in; selected account or explicit guest bypasses welcome',()=>{
 assert.equal(shouldShowWelcome({uid:null,guestChosen:false}),true);
 assert.equal(shouldShowWelcome({uid:'existing-account',guestChosen:false}),false);
 assert.equal(shouldShowWelcome({uid:null,guestChosen:true}),false);
});
test('welcome uses existing handlers and disables unavailable sign-in',()=>{
 const nodes=Object.fromEntries(['[data-welcome-login]','[data-welcome-guest]','.av-welcome-status'].map(k=>[k,{addEventListener(_event,fn){this.click=fn;}}]));
 const element={querySelector:s=>nodes[s]};let clicked='';
 renderWelcome({element,account:{status:'guest',config:{enabled:true}},online:true,onLogin:()=>{clicked='login';},onGuest:()=>{clicked='guest';}});
 assert.match(element.innerHTML,/avilog-logo\.svg/);assert.equal(nodes['[data-welcome-login]'].disabled,false);nodes['[data-welcome-login]'].click();assert.equal(clicked,'login');
 renderWelcome({element,online:false,onLogin:()=>{},onGuest:()=>{clicked='guest';}});assert.equal(nodes['[data-welcome-login]'].disabled,true);assert.match(nodes['.av-welcome-status'].textContent,/offline/);nodes['[data-welcome-guest]'].click();assert.equal(clicked,'guest');
});
