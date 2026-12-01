const { chromium } = require('@playwright/test');
const H = require('./tests/e2e/helpers/gameplay');
const fs = require('fs');
const out='docs/report-screenshots/';
(async()=>{
const browser=await chromium.launch({channel:'chromium'});
const page=await browser.newPage({baseURL:'http://127.0.0.1:8105',viewport:{width:390,height:844},deviceScaleFactor:2});
page.setDefaultTimeout(20000);
const records=[];
const snap=async(name,detail)=>{await page.waitForTimeout(1200);await page.screenshot({path:out+name,animations:'allow'});records.push({name,detail});fs.writeFileSync(out+'capture-log.json',JSON.stringify(records,null,2));console.log('CAPTURED',name)};
try {
await page.goto('/');await page.getByRole('button',{name:'Play vs Bots',exact:true}).waitFor();await page.evaluate(()=>document.fonts.ready);
await snap('01-home-screen.png','Home, before starting a game');
await snap('02-home-history-navigation.png','Home includes visible History navigation');
await H.button(page,'History').click();await page.getByText('History is unavailable',{exact:true}).waitFor();await snap('13-history-empty-or-error.png','Genuine missing Firebase configuration error; no network records retrieved');
await page.goto('/');await page.waitForFunction(()=>!!window.__CARD502_TEST__);await page.evaluate(()=>window.__CARD502_TEST__.setSeed(3));
await H.button(page,'Play vs Bots').click();await snap('03-player-setup.png','Default setup options');
await page.getByRole('textbox',{name:'Your name'}).fill('Nawal');await H.button(page,'Fewer bots').click();await page.getByRole('textbox',{name:'Your name'}).blur();await snap('04-player-names.png','Nawal versus Nova, seed 3');
await H.button(page,'Deal the cards').click();await page.waitForURL('**/game');await page.waitForTimeout(2200);
await snap('05-initial-gameplay.png','Real seed-3 seven-card deal');
await snap('06-human-player-turn.png','Human turn before first action');await snap('14-mobile-layout.png','390 x 844 CSS pixel gameplay, 2x PNG resolution');
await page.setViewportSize({width:1024,height:900});await snap('15-tablet-or-desktop-layout.png','Same live game at 1024 x 900 CSS pixels');await page.setViewportSize({width:390,height:844});await page.waitForTimeout(1200);
let special=false,bot=false,round=false;
for(let step=0;step<1600;step++){
let {state}=await H.read(page);
if(step%20===0)console.log('STEP',step,'round',state.round,'phase',state.phase,'scores',state.players.map(p=>p.score));
if(state.phase==='gameOver'){
await H.button(page,'Game Over - final standings').click();await page.waitForURL('**/game-over');await snap('10-game-over.png','Naturally completed game; no score or state replacement');
await H.button(page,'Play again').click();await page.waitForURL('**/game');await page.waitForTimeout(2000);await snap('11-new-game-or-replay.png','Real Play again action resets game to round 1');break;
}
if(state.phase==='roundOver'){
if(!round){await H.button(page,'See round results').click();await page.waitForURL('**/results');await snap('09-round-results.png','Scores produced by playing a complete real round');round=true;}
await H.button(page,'Next Round').filter({visible:true}).last().click();await page.waitForURL('**/game');await page.waitForTimeout(1600);continue;
}
if(state.players[state.currentPlayer].isBot){
if(!bot){await snap('08-bot-turn.png','Live bot turn or immediate resulting action');bot=true;}
await page.waitForTimeout(500);continue;
}
const action=H.chooseBotMove(state);
if(action.type==='PLAY_CARD'){
const card=state.players[state.currentPlayer].hand.find(c=>c.id===action.cardId);
await H.tap(page,card);await H.playButton(page,card).click();
if(card.rank==='J'){
await H.button(page,'Call Hearts').waitFor();if(!special){await snap('07-special-card-interaction.png','Legal Jack selected; real suit-choice sheet before committing');}
await H.button(page,'Call '+action.chosenSuit[0].toUpperCase()+action.chosenSuit.slice(1)).click();
if(!special){await snap('07b-special-card-result.png','State after actual Jack suit selection; bot may have responded');special=true;}
}
}else{
const label=action.type==='PASS'?'Accept skip':state.pendingDraw>0?'Take '+state.pendingDraw:H.R.getPlayableCards(state,state.currentPlayer).length?'Draw':'Draw a card';
await H.button(page,label).filter({visible:true}).last().click();
}
await page.waitForTimeout(350);
}
console.log('FINISHED',JSON.stringify(records));
}catch(e){console.error(e);console.log(await page.locator('body').ariaSnapshot());process.exitCode=1;}finally{await browser.close();}
})();
