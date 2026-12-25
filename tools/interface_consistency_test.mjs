import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import axe from 'axe-core';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
try {
 for(const width of [320,390,944,1440]) for(const scheme of ['light','dark']) {
  const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setViewport({width,height:900});await page.emulateMediaFeatures([{name:'prefers-color-scheme',value:scheme},{name:'prefers-reduced-motion',value:'reduce'}]);
  await page.goto(process.env.TEST_URL||'http://127.0.0.1:3000/',{waitUntil:'networkidle0'});await page.addScriptTag({content:axe.source});
  const active='nav[aria-label="Navigation principale"] button[aria-current=page]';await page.hover(active);
  const navStyle=await page.$eval(active,e=>({cursor:getComputedStyle(e).cursor,bg:getComputedStyle(e).backgroundColor,color:getComputedStyle(e).color}));assert.equal(navStyle.cursor,'pointer');assert.equal(navStyle.bg,'rgb(35, 44, 68)');assert.equal(navStyle.color,'rgb(255, 255, 255)');
  await page.click('nav button::-p-text(Paramètres)');
  const principal=await page.evaluate(()=>{const badge=[...document.querySelectorAll('span')].find(e=>e.textContent.trim()==='Responsable');const b=badge.getBoundingClientRect(),t=badge.parentElement.querySelector('span:last-child').getBoundingClientRect(),box=badge.parentElement.getBoundingClientRect();return {text:badge.parentElement.textContent.replace(/\s+/g,' ').trim(),font:parseFloat(getComputedStyle(badge).fontSize),badge:b.toJSON(),desc:t.toJSON(),box:box.toJSON()}});assert(principal.text.includes('Responsable Le Dr Alexander Vance'));assert(principal.font>=11);assert(principal.box.left>=0&&principal.box.right<=width+1);assert(principal.badge.right<=principal.desc.left+1||principal.badge.bottom<=principal.desc.top+1);
  for(const label of ['Cabinet','Cité ou ville','Adresse','Téléphone portable','E-mail']){
   const field=await page.$(`input[aria-label="${label}"]`);assert(field, label);const metrics=await field.evaluate(el=>{const i=el.getBoundingClientRect(), t=el.parentElement.querySelector('span').getBoundingClientRect();return {input:i.toJSON(),label:t.toJSON(),labelScroll:el.parentElement.querySelector('span').scrollWidth,labelClient:el.parentElement.querySelector('span').clientWidth}});
   assert(metrics.input.height>=40);assert(metrics.label.bottom<=metrics.input.top+1,`${label} superposé`);assert(metrics.labelScroll<=metrics.labelClient+1,`${label} tronqué`);
  }
  await page.click('#settings-tab-hours');assert.equal(await page.$eval('input[aria-label*="Alexander Vance"]',e=>e.value),'Salle 1');
  await page.click('nav button::-p-text(Finances)');await page.click('[aria-label="Période de facturation"] button::-p-text(Toutes les dates)');await page.click('main li button[aria-haspopup="dialog"]');
  const footer=await page.evaluate(()=>{const d=document.querySelector('[role=dialog]'); const buttons=[...d.querySelectorAll('button')];const map={}; for(const name of ['Dossier patient','Fermer','Enregistrer un paiement']){const b=buttons.find(e=>e.textContent.trim()===name);if(b)map[name]=b.getBoundingClientRect().toJSON()}return map});
  assert(footer['Fermer']); if(footer['Enregistrer un paiement']) {const a=footer['Fermer'],b=footer['Enregistrer un paiement'];assert(a.height>=40&&b.height>=40);assert(width<640 ? a.bottom<=b.top+1 : a.right<=b.left+1);}
  assert(!await page.$('[role=dialog] button::-p-text(rappel)'));await new Promise(r=>setTimeout(r,350));
  const violations=await page.evaluate(async()=>(await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>({id:v.id,html:v.nodes.map(n=>n.html)})));assert.deepEqual(violations,[],JSON.stringify(violations));
  await page.click('[role=dialog] [aria-label="Fermer"]');await page.click('nav button::-p-text(Mes patients)');await page.hover('button::-p-text(Ajouter le patient)');await new Promise(r=>setTimeout(r,300));assert.equal(await page.$('[role=tooltip]::-p-text(Créer un dossier patient)'),null);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));assert.deepEqual(errors,[]);await page.close();console.log(`OK interface ${width}px ${scheme}`);
 }
} finally {await browser.close()}
