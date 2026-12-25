import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
try{for(const width of [320,768,1440]){const page=await browser.newPage();await page.setViewport({width,height:800});await page.goto(process.env.TEST_URL||'http://127.0.0.1:3007/',{waitUntil:'networkidle0'});
async function check(selector){await page.keyboard.press('Tab');await page.focus(selector);await page.$eval(selector,e=>e.getAnimations().forEach(a=>a.finish()));const s=await page.$eval(selector,e=>{const c=getComputedStyle(e);return {outline:c.outlineStyle,width:c.outlineWidth,color:c.outlineColor,offset:c.outlineOffset,shadow:c.boxShadow}});assert.deepEqual(s,{outline:'solid',width:'2px',color:'rgb(35, 59, 99)',offset:'-2px',shadow:'none'});}
await page.click('nav button::-p-text(Salle d’attente)');await check('#waiting-search');await page.type('#waiting-search','essai');assert.equal(await page.$eval('#waiting-search',e=>e.value),'essai');await page.click('nav button::-p-text(Paramètres)');await check('input[aria-label="Cabinet"]');await page.close();console.log('OK focus unique',width)}}finally{await browser.close()}
