import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
try { for (const width of [1440,390]) {
 const page=await browser.newPage(); await page.setViewport({width,height:900}); await page.goto('http://127.0.0.1:3000/',{waitUntil:'networkidle0'});
 const layout=await page.evaluate(()=>{const a=document.querySelector('[aria-labelledby="agenda-morning"]'),b=document.querySelector('[aria-labelledby="agenda-afternoon"]'); const rect=e=>{let r=e.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom}};return {a:rect(a),b:rect(b),morning:a.innerText,afternoon:b.innerText};});
 assert(layout.morning.includes('08:30')); assert(layout.afternoon.includes('14:30')); assert(!layout.morning.includes('14:30')); assert(!layout.afternoon.includes('08:30'));
 if(width>1000) assert(layout.b.x>=layout.a.right); else assert(layout.b.y>=layout.a.bottom);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
 await page.click('[aria-labelledby="agenda-afternoon"] button'); await page.waitForSelector('[role="dialog"]'); await page.close();
 } console.log('OK agenda matin et après-midi, responsive et réservation'); } finally {await browser.close()}
