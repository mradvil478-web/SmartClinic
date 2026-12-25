import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import axe from 'axe-core';
import assert from 'node:assert/strict';
const browser = await puppeteer.launch({args: chromium.args, executablePath: await chromium.executablePath(), headless:true});
try {
 for (const width of [390, 944, 1440]) {
  const page = await browser.newPage(); const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.setViewport({width,height:900}); await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  await page.goto(process.env.TEST_URL || 'http://127.0.0.1:3000/',{waitUntil:'networkidle0'});
  await page.click('button[data-agenda-booked="false"]');
  const pos = await page.evaluate(()=>{const d=document.querySelector('[role=dialog]');const buttons=[...d.querySelectorAll('button')]; const close=buttons.find(b=>b.textContent.trim()==='Fermer').getBoundingClientRect();const book=buttons.find(b=>b.textContent.trim()==='Réserver le rendez-vous').getBoundingClientRect();const dialog=d.getBoundingClientRect();return {close:close.toJSON(),book:book.toJSON(),dialog:dialog.toJSON()}});
  if(width>=640) {assert(pos.close.right<=pos.book.left);assert(Math.abs(pos.book.right-(pos.dialog.right-20))<3)} else assert(pos.close.bottom<=pos.book.top);
  await page.click('[role=dialog] button::-p-text(Fermer)');
  await page.click('nav button::-p-text(Mes patients)'); await page.click('main section ul li button::-p-text(Lucas Moreau)');
  await page.click('[aria-label="Actions du patient"]');await page.click('#express-orders-menu button::-p-text(Allergies et antécédents)');await page.click('button::-p-text(Ajouter une allergie ou intolérance)');
  await page.click('#allergen-since');
  await page.waitForSelector('[data-slot=popover-content]');
  const visibility=await page.evaluate(()=>{const pop=document.querySelector('[data-slot=popover-content]'), dialog=pop.parentElement.closest('[role=dialog]'), a=pop.getBoundingClientRect(), d=dialog.getBoundingClientRect();return {top:a.top,bottom:a.bottom,left:a.left,right:a.right,dialogTop:d.top,dialogBottom:d.bottom,dialogLeft:d.left,dialogRight:d.right}});
  assert(visibility.top >= 0 && visibility.bottom <= 900 && visibility.left >= 0 && visibility.right <= width, `calendrier tronqué : ${JSON.stringify(visibility)}`);
  assert.equal(await page.$eval('[data-slot=popover-content] button[data-day="10/20/2026"]', e => e.disabled), true);
  await page.addScriptTag({content:axe.source}); const violations=await page.evaluate(async()=> (await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.html)}))); assert.deepEqual(violations,[]);
  await page.keyboard.press('Escape'); assert(await page.$('[role=dialog]')); assert.equal(await page.$('[data-slot=popover-content]'),null); assert.equal(await page.evaluate(()=>document.activeElement.id),'allergen-since');
  await page.click('#allergen-since'); await page.waitForSelector('[data-slot=popover-content]');
  const target=await page.$('[data-slot=popover-content] button[data-day="10/18/2026"]'); assert(target); await target.click();
  assert((await page.$eval('#allergen-since',e=>e.textContent)).includes('18/10/2026'));
  await page.type('#allergen-name','Arachide'); await page.click('[role=dialog] button[type=submit]'); await page.waitForFunction(()=>!document.querySelector('[role=dialog]'));
  assert((await page.evaluate(()=>document.body.innerText)).includes('Arachide')); assert.deepEqual(errors,[]); await page.close();
 }
 console.log('OK disposition des actions et calendrier français, sélection, clavier, dates futures et axe');
} finally {await browser.close();}
