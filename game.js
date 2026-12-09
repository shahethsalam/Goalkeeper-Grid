(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const $ = id => document.getElementById(id);

  const levels = [
    { name:'WARM UP', shots:5, target:3, speed:3.1, spread:0.18 },
    { name:'LEFT & RIGHT', shots:6, target:4, speed:3.35, spread:0.25 },
    { name:'ANGLE CHECK', shots:6, target:4, speed:3.65, spread:0.34 },
    { name:'QUICK REFLEX', shots:7, target:5, speed:3.9, spread:0.42 },
    { name:'WIDE STRIKES', shots:7, target:5, speed:4.15, spread:0.52 },
    { name:'RISING PRESSURE', shots:8, target:6, speed:4.35, spread:0.6 },
    { name:'THE CHALLENGE', shots:8, target:6, speed:4.65, spread:0.72 },
    { name:'GRID MASTER', shots:9, target:7, speed:4.9, spread:0.82 }
  ];

  let levelIndex = 0, saves = 0, shots = 0, keeperX = 450;
  let ball = null, particles = [], state = 'intro', lastTime = 0;
  let shotDelay = 0.8, keys = {}, pointerDown = false, soundOn = false;
  let feedback = '', feedbackTime = 0, audioCtx = null;
  let saveStreak = 0;
  let bestStreak = Number(localStorage.getItem('goalkeeper-grid-best-streak')) || 0;
  let bestLevel = Math.max(1, Math.min(8, Number(localStorage.getItem('goalkeeper-grid-best-level')) || 1));
  // Invalidates delayed shot callbacks when a level is restarted.
  let roundId = 0;
  const W = 900, H = 540, goal = { x:125, y:65, w:650, h:260 };
  const keeper = { y:365, w:118, h:48, speed:560 };
  const current = () => levels[levelIndex];

  function updateHud() {
    let streakCard = $('streakValue');
    if (!streakCard) {
      const card = document.createElement('div');
      card.className = 'hud-card';
      card.innerHTML = '<span class="hud-label">STREAK / BEST</span><strong id="streakValue">0 / 0</strong>';
      document.querySelector('.hud').appendChild(card);
      streakCard = $('streakValue');
    }
    streakCard.querySelector('strong').textContent = saveStreak + ' / ' + bestStreak;
    if (!$('accuracyValue')) {
      const card = document.createElement('div');
      card.className = 'hud-card';
      card.innerHTML = '<span class="hud-label">SAVE ACCURACY</span><strong id="accuracyValue">—</strong>';
      document.querySelector('.hud').appendChild(card);
    }
    $('levelValue').textContent = String(levelIndex + 1).padStart(2,'0') + ' / 08';
    $('savesValue').textContent = saves;
    $('shotsValue').textContent = shots + ' / ' + current().shots;
    $('accuracyValue').textContent = shots ? Math.round(saves / shots * 100) + '%' : '—';
    $('targetValue').textContent = current().target + ' saves';
    $('levelName').textContent = current().name;
    if ($('bestLevelValue')) $('bestLevelValue').textContent = String(bestLevel).padStart(2, '0') + ' / 08';
  }
  function showOverlay(icon, eyebrow, title, message, button) {
    $('overlayIcon').textContent = icon;
    $('overlayEyebrow').textContent = eyebrow;
    $('overlayTitle').textContent = title;
    $('overlayMessage').textContent = message;
    $('startBtn').innerHTML = button + ' <span>→</span>';
    $('overlay').classList.remove('hidden');
  }
  function hideOverlay() { $('overlay').classList.add('hidden'); }
  function startLevel() {
    roundId++;
    sparkleIntro();
    saves = 0; shots = 0; saveStreak = 0; keeperX = W/2; ball = null; particles = [];
    shotDelay = 0.8; feedback = ''; state = 'playing';
    updateHud(); hideOverlay();
    $('hintText').textContent = 'Track the ball and get in its path!';
  }
  function startShot() {
    const cfg = current();
    const margin = 55 + cfg.spread * 110;
    const targetX = 165 + Math.random() * 570;
    const startX = Math.max(145, Math.min(755, targetX + (Math.random()-.5)*margin*2));
    ball = { x:startX, y:95, startX, targetX, targetY:keeper.y+keeper.h/2, r:13, speed:cfg.speed*100, trail:[], resolved:false };
  }
  function finishShot(saved) {
    if (!ball || ball.resolved) return;
    ball.resolved = true; shots++;
    if (saved) {
      saves++; saveStreak++;
      if (saveStreak > bestStreak) {
        bestStreak = saveStreak;
        try { localStorage.setItem('goalkeeper-grid-best-streak', String(bestStreak)); } catch (e) {}
      }
      feedback = saveStreak >= 3 ? saveStreak + ' IN A ROW!' : 'SAVE!'; burst(ball.x, ball.y, '#d4ff79');
      playTone(660, .09); $('hintText').textContent = 'Great save! Get ready for the next shot.';
    } else {
      saveStreak = 0;
      feedback = 'GOAL!'; burst(ball.x, ball.y, '#ff986e');
      playTone(180, .16); $('hintText').textContent = 'The ball got past you. Reset your position!';
    }
    feedbackTime = 0.8; updateHud();
    const shotRoundId = roundId;
    setTimeout(() => {
      if (shotRoundId !== roundId || state !== 'playing') return;
      ball = null;
      if (shots >= current().shots) finishLevel();
      else shotDelay = 0.65;
    }, 550);
  }
  function finishLevel() {
    state = 'result';
    const passed = saves >= current().target;
    if (passed) {
      bestLevel = Math.max(bestLevel, levelIndex + 1);
      try { localStorage.setItem('goalkeeper-grid-best-level', String(bestLevel)); } catch (e) {}
      if (levelIndex === levels.length-1) {
        showOverlay('🏆','CHAMPION','Grid Master!','You completed all 8 levels with '+saves+' saves in the final round. Incredible goalkeeping!','Play Again');
        $('startBtn').onclick = () => { levelIndex=0; $('startBtn').onclick=defaultStart; startLevel(); };
      } else {
        showOverlay('⭐','LEVEL COMPLETE','Brilliant keeping!','You made '+saves+' saves. Target was '+current().target+'. Ready for the next challenge?','Next Level');
        $('startBtn').onclick = () => { levelIndex++; $('startBtn').onclick=defaultStart; startLevel(); };
      }
    } else {
      showOverlay('🧤','KEEP PRACTISING','So close!','You made '+saves+' saves. You need '+current().target+' to pass. Give this level another try.','Try Again');
      $('startBtn').onclick = () => { $('startBtn').onclick=defaultStart; startLevel(); };
    }
    updateHud();
  }
  function defaultStart() { $('startBtn').onclick = defaultStart; startLevel(); }
  // Quick recovery control: return the keeper to the middle of the goal.
  const centerBtn = document.createElement('button');
  centerBtn.id = 'centerKeeperBtn';
  centerBtn.className = 'text-btn';
  centerBtn.type = 'button';
  centerBtn.textContent = '◎ Center keeper';
  centerBtn.setAttribute('aria-label', 'Move goalkeeper to the center of the goal');
  $('restartBtn').parentElement.insertBefore(centerBtn, $('restartBtn'));
  centerBtn.addEventListener('click', () => {
    moveKeeper(W / 2);
    $('hintText').textContent = 'Keeper centered. Track the next shot!';
  });

  $('startBtn').addEventListener('click', defaultStart);
  $('restartBtn').addEventListener('click', () => { $('startBtn').onclick=defaultStart; startLevel(); });
  $('soundBtn').addEventListener('click', () => {
    soundOn = !soundOn;
    $('soundBtn').innerHTML = '♪ <span>Sound: '+(soundOn?'On':'Off')+'</span>';
  });

  function playTone(freq, duration) {
    if (!soundOn) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
      osc.frequency.value=freq; osc.type='sine'; gain.gain.setValueAtTime(.07,audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration);
      osc.connect(gain); gain.connect(audioCtx.destination); osc.start(); osc.stop(audioCtx.currentTime+duration);
    } catch(e) {}
  }
  function burst(x,y,color) {
    for(let i=0;i<18;i++) particles.push({x,y,vx:(Math.random()-.5)*230,vy:(Math.random()-.5)*230,life:.55,color});
  }
  function sparkleIntro() {
    const colors = ['#f4ff9b','#ffffff','#8fffe0','#a8c7ff','#ffd58a'];
    for (let i = 0; i < 95; i++) {
      const angle = Math.random() * Math.PI * 2, speed = 35 + Math.random() * 155;
      particles.push({x:Math.random()*W,y:Math.random()*H,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,life:1.1+Math.random()*.9,color:colors[i%colors.length],sparkle:true});
    }
  }
  function moveKeeper(x) { keeperX = Math.max(goal.x+keeper.w/2+3, Math.min(goal.x+goal.w-keeper.w/2-3,x)); }
  function pointerMove(e) {
    if (state !== 'playing') return;
    const rect=canvas.getBoundingClientRect();
    moveKeeper((e.clientX-rect.left)/rect.width*W);
  }
  canvas.addEventListener('pointerdown', e => { pointerDown=true; canvas.setPointerCapture(e.pointerId); pointerMove(e); });
  canvas.addEventListener('pointermove', e => { if(pointerDown) pointerMove(e); });
  const releasePointer = () => { pointerDown = false; };
  canvas.addEventListener('pointerup', releasePointer);
  canvas.addEventListener('pointercancel', releasePointer);
  canvas.addEventListener('lostpointercapture', releasePointer);
  window.addEventListener('keydown', e => { keys[e.key.toLowerCase()]=true; if(['ArrowLeft','ArrowRight',' '].includes(e.key)) e.preventDefault(); });
  window.addEventListener('keyup', e => keys[e.key.toLowerCase()]=false);
  const clearHeldControls = () => { keys = {}; pointerDown = false; };
  window.addEventListener('blur', clearHeldControls);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearHeldControls(); });
  $('leftBtn').addEventListener('pointerdown', e=>{e.preventDefault();keys.leftBtn=true;});
  $('rightBtn').addEventListener('pointerdown', e=>{e.preventDefault();keys.rightBtn=true;});
  ['leftBtn','rightBtn'].forEach(id=>{ $(id).addEventListener('pointerup',()=>keys[id]=false); $(id).addEventListener('pointerleave',()=>keys[id]=false); $(id).addEventListener('pointercancel',()=>keys[id]=false); });

  function drawField() {
    const g=ctx.createLinearGradient(0,0,0,H); g.addColorStop(0,'#1c5738'); g.addColorStop(1,'#0d3b28');
    ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
    for(let i=0;i<10;i++){ctx.fillStyle=i%2?'#ffffff06':'#001d1010';ctx.fillRect(0,i*54,W,54);}
    ctx.strokeStyle='#c6f0ce30';ctx.lineWidth=2;
    ctx.strokeRect(40,20,820,490);
    ctx.beginPath();ctx.moveTo(40,270);ctx.lineTo(860,270);ctx.stroke();
    ctx.beginPath();ctx.arc(450,270,72,0,Math.PI*2);ctx.stroke();
    // penalty area and spot
    ctx.strokeRect(205,20,490,190); ctx.strokeRect(315,20,270,90);
    ctx.fillStyle='#d8f2d8';ctx.beginPath();ctx.arc(450,165,4,0,Math.PI*2);ctx.fill();
    // Goal frame
    ctx.fillStyle='#e8f2e7';ctx.fillRect(goal.x-7,goal.y-8,goal.w+14,10);
    ctx.fillRect(goal.x-7,goal.y-8,10,goal.h+8);ctx.fillRect(goal.x+goal.w-3,goal.y-8,10,goal.h+8);
    ctx.strokeStyle='#e8f2e76e';ctx.lineWidth=1;
    for(let x=goal.x;x<=goal.x+goal.w;x+=32){ctx.beginPath();ctx.moveTo(x,goal.y);ctx.lineTo(x,goal.y+goal.h);ctx.stroke();}
    for(let y=goal.y;y<=goal.y+goal.h;y+=26){ctx.beginPath();ctx.moveTo(goal.x,y);ctx.lineTo(goal.x+goal.w,y);ctx.stroke();}
    // keeper shadow
    ctx.fillStyle='#00190d55';ctx.beginPath();ctx.ellipse(keeperX,keeper.y+keeper.h+8,75,10,0,0,Math.PI*2);ctx.fill();
  }
  function drawKeeper() {
    const x=keeperX, y=keeper.y;
    // arms
    ctx.lineCap='round';ctx.strokeStyle='#f1b98c';ctx.lineWidth=13;
    ctx.beginPath();ctx.moveTo(x-28,y+15);ctx.lineTo(x-52,y+4);ctx.moveTo(x+28,y+15);ctx.lineTo(x+52,y+4);ctx.stroke();
    // gloves
    ctx.fillStyle='#d3f56e';ctx.beginPath();ctx.arc(x-55,y+2,12,0,Math.PI*2);ctx.arc(x+55,y+2,12,0,Math.PI*2);ctx.fill();
    // body
    ctx.fillStyle='#f0a36f';ctx.beginPath();ctx.arc(x,y-10,17,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#f4d7b5';ctx.beginPath();ctx.arc(x,y-13,12,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#e9f4e7';ctx.beginPath();ctx.roundRect(x-31,y+7,62,38,9);ctx.fill();
    ctx.fillStyle='#c5f36a';ctx.fillRect(x-7,y+8,14,36);
    ctx.fillStyle='#10281c';ctx.font='bold 12px Manrope';ctx.textAlign='center';ctx.fillText('GK',x,y+31);
    ctx.fillStyle='#203f2c';ctx.fillRect(x-25,y+43,20,13);ctx.fillRect(x+5,y+43,20,13);
    ctx.fillStyle='#e8f2e7';ctx.fillRect(x-30,y+54,28,7);ctx.fillRect(x+2,y+54,28,7);
  }
  function drawBall() {
    if(!ball)return;
    ball.trail.forEach((p,i)=>{ctx.globalAlpha=(i/ball.trail.length)*.25;ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(p.x,p.y,ball.r*(i/ball.trail.length),0,Math.PI*2);ctx.fill();});
    ctx.globalAlpha=1;
    ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(ball.x,ball.y,ball.r,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#24372b';ctx.lineWidth=2;ctx.beginPath();ctx.arc(ball.x,ball.y,ball.r*.58,0,Math.PI*2);ctx.stroke();
    ctx.fillStyle='#263b2e';for(let a=0;a<5;a++){let ang=a*Math.PI*2/5;ctx.beginPath();ctx.arc(ball.x+Math.cos(ang)*7,ball.y+Math.sin(ang)*7,2.4,0,Math.PI*2);ctx.fill();}
    ctx.strokeStyle='#fff9';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(ball.startX,95);ctx.lineTo(ball.targetX,keeper.y+keeper.h/2);ctx.setLineDash([5,9]);ctx.stroke();ctx.setLineDash([]);
  }
  function draw() {
    drawField(); drawKeeper(); drawBall();
    particles.forEach(p=>{ctx.globalAlpha=Math.min(1,Math.max(0,p.life/(p.sparkle?1.8:.55)));ctx.fillStyle=p.color;ctx.shadowColor=p.color;ctx.shadowBlur=p.sparkle?13:0;ctx.beginPath();ctx.arc(p.x,p.y,p.sparkle?2.2:3,0,Math.PI*2);ctx.fill();if(p.sparkle){ctx.fillRect(p.x-5,p.y-.6,10,1.2);ctx.fillRect(p.x-.6,p.y-5,1.2,10);}});ctx.shadowBlur=0;ctx.globalAlpha=1;
    if(feedbackTime>0){ctx.save();ctx.textAlign='center';ctx.font='800 30px Manrope';ctx.fillStyle=feedback==='SAVE!'?'#d4ff79':'#ffad8d';ctx.shadowColor='#001';ctx.shadowBlur=12;ctx.fillText(feedback,450,405);ctx.restore();}
    if(state==='playing' && !ball){ctx.fillStyle='#e5f2e6a0';ctx.font='500 13px Manrope';ctx.textAlign='center';ctx.fillText('GET READY…',450,40);}
  }
  function update(dt) {
    if(state==='playing') {
      const direction=(keys.arrowleft||keys.a||keys.leftBtn?-1:0)+(keys.arrowright||keys.d||keys.rightBtn?1:0);
      if(direction) moveKeeper(keeperX+direction*keeper.speed*dt);
      if(ball && !ball.resolved) {
        ball.trail.push({x:ball.x,y:ball.y});if(ball.trail.length>8)ball.trail.shift();
        const endY=keeper.y+keeper.h/2;
        const t=Math.min(1,ball.speed*dt/(endY-ball.y));
        ball.x += (ball.targetX-ball.x)*t; ball.y += ball.speed*dt;
        if(ball.y>=endY) {
          const saved=Math.abs(ball.x-keeperX)<keeper.w/2+ball.r+12;
          finishShot(saved);
        }
      } else if(!ball) {
        shotDelay-=dt;if(shotDelay<=0)startShot();
      }
    }
    particles.forEach(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;});
    particles=particles.filter(p=>p.life>0);
    feedbackTime=Math.max(0,feedbackTime-dt);
  }
  function loop(time) {
    const dt=Math.min((time-lastTime)/1000||0,.033);lastTime=time;
    update(dt);draw();requestAnimationFrame(loop);
  }
  sparkleIntro();
  updateHud(); requestAnimationFrame(loop);
})();