import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
try{for(const width of [320,1440]){
 const p=await browser.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.setViewport({width,height:800});await p.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);await p.goto(process.env.TEST_URL||'http://127.0.0.1:3007/',{waitUntil:'networkidle0'});
 await p.click('nav button::-p-text(Équipe)');await p.click('section button::-p-text(Ajouter membre)');
 await p.type('#memberFirstName','Nadia');await p.type('#memberLastName','Exemple');await p.click('[role=radio]::-p-text(Infirmier)');await p.type('#memberRole','Soins');await p.type('#memberEmail','demo@example.test');await p.type('#memberPhone','0555123456');
 const submit='[role=dialog] button[type=submit]';assert(await p.$eval(submit,e=>e.disabled));await p.type('#memberDemoPassword','fiction123');await p.click(submit);await p.waitForFunction(()=>!document.querySelector('[role=dialog]'));
 assert((await p.$eval('main',e=>e.innerText)).includes('Nadia Exemple'));await p.click('button::-p-text(Nadia Exemple)');assert.equal(await p.$('button::-p-text(Ajouter une photo)'),null);
 await p.click('button[aria-label*="Alexander Vance"]');await p.click('[role=menuitem]::-p-text(Mon profil)');assert((await p.$eval('#profile-panel-identity',e=>e.innerText)).includes('aucune connexion réelle'));
 const upload=await p.$('input[aria-label="Choisir ma photo"]');await upload.uploadFile('/home/user/Med/public/favicon-smartclinic-180.png');await p.waitForSelector('button::-p-text(Retirer ma photo)');
 await p.click('button::-p-text(Définir un mot de passe fictif)');const boxes=await p.$$('#profile-panel-identity input[type=password]');await boxes[0].type('fictif123');await boxes[1].type('fictif123');await p.click('#profile-panel-identity button[type=submit]');await p.waitForSelector('button::-p-text(Modifier mon mot de passe fictif)');
 await p.click('button::-p-text(Modifier mon mot de passe fictif)');let all=await p.$$('#profile-panel-identity input[type=password]');await all[0].type('incorrect');await all[1].type('nouveau123');await all[2].type('nouveau123');await p.click('#profile-panel-identity button[type=submit]');await p.waitForSelector('[role=alert]');assert((await p.$eval('[role=alert]',e=>e.innerText)).includes('incorrect'));await p.focus('#profile-panel-identity input[type=password]');await p.keyboard.down('Control');await p.keyboard.press('A');await p.keyboard.up('Control');await p.type('#profile-panel-identity input[type=password]','fictif123');await p.click('#profile-panel-identity button[type=submit]');await p.waitForSelector('button::-p-text(Modifier mon mot de passe fictif)');
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);await p.close();console.log('OK compte fictif et photo profil',width);
}}finally{await browser.close()}
