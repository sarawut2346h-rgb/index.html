(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const frequencies = [20,25,31.5,40,50,63,80,100,125,160,200,250,315,400,500,630,800,1000,1250,1600,2000,2500,3150,4000,5000,6300,8000,10000,12500,16000,20000];
  const modes = {31: frequencies, 15: [25,40,63,100,160,250,400,630,1000,1600,2500,4000,6300,10000,16000], 10: [31.5,63,125,250,500,1000,2000,4000,8000,16000]};
  const themes = [
    ["flame","No12 Flame","#ff6a2b"],["cyber","Cyber Neon","#00e5ff"],
    ["aurora","Aurora Pulse","#10b981"],["crimson","Crimson Drift","#f43f5e"],
    ["violet","Violet Synth","#a855f7"],["solar","Solar Gold","#facc15"],
    ["ocean","Ocean Blue","#3b82f6"],["mint","Mint Fresh","#34d399"],
    ["rose","Rose Pink","#fb7185"],["amethyst","Amethyst","#8b5cf6"],
    ["ruby","Ruby Fire","#dc2626"],["arctic","Arctic Silver","#94a3b8"]
  ];
  const presets = {
    "Flat": [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
    "เบสหนัก": [5,5,4,4,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,2,2,2,1,1,0,0,0],
    "เบสนุ่มลึก": [4,4,4,3,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1,1,0,0,0,0],
    "เสียงร้อง": [-2,-2,-1,-1,0,0,0,0,1,2,3,3,3,2,2,2,2,2,2,2,1,1,0,0,0,0,0,0,0,0,0],
    "ร้องหวาน": [-2,-2,-1,0,0,0,0,0,1,2,2,2,2,2,2,2,2,2,2,2,1,1,1,1,1,1,0,0,0,0,0],
    "Pop": [2,2,2,1,1,0,0,0,0,0,0,0,1,1,1,1,1,1,2,2,2,2,2,2,1,1,1,1,0,0,0],
    "Rock": [4,4,3,2,1,0,-1,-1,-1,0,1,2,2,2,1,0,0,1,2,3,3,3,3,3,2,2,2,1,1,1,0],
    "EDM": [4,5,5,4,3,2,1,0,-1,-1,0,0,1,1,0,0,0,1,2,2,3,3,3,3,2,2,2,1,1,0,0],
    "Hip-Hop": [5,5,4,3,2,1,0,0,0,0,0,0,0,0,0,0,1,1,2,2,2,2,2,2,1,1,1,0,0,0,0],
    "Jazz": [2,2,1,1,0,0,0,0,0,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    "Classical": [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
    "Acoustic": [2,2,1,1,0,0,0,0,0,0,1,1,1,1,1,1,1,1,2,2,2,2,2,2,1,1,1,1,0,0,0],
    "Vocal": [-2,-2,-1,-1,0,0,0,0,1,2,3,3,3,3,2,2,2,2,2,2,1,1,1,1,0,0,0,0,0,0,0]
  };

  let enabled = true, bandCount = 31, gains = presets.Flat.slice(), activePreset = "Flat";
  let peak = -60, maxPeak = -60, clipped = 0, audio = null, nodes = null, toneOn = false, toneOsc = null, toneGain = null, meterFrame = 0;
  let subEnabled = false;

  function notify(message) { const el = $("statusToast"); if (el) el.textContent = message; }
  function dbText(v) { return (v > 0 ? "+" : "") + Number(v).toFixed(1) + " dB"; }
  function getPlugin() {
    try { return window.Capacitor?.Plugins?.No12Audio || null; } catch (_) { return null; }
  }
  function syncNative() {
    const plugin = getPlugin();
    if (!plugin?.syncGlobalDsp) return;
    const payload = {enabled, gains: gains.slice(), bass: Number($("bassBoostSlider")?.value || 0),
      masterBoost: Number($("masterBoostSlider")?.value || 0), crossover: Number($("subCutoffSlider")?.value || 80) / 200,
      limiter: true, bandMode: String(bandCount)};
    Promise.resolve(plugin.syncGlobalDsp(payload)).catch(err => console.warn("[No12] Native DSP unavailable", err));
  }

  function setTheme(name) {
    document.body.dataset.theme = name;
    document.querySelectorAll(".theme-btn").forEach(b => b.classList.toggle("active", b.dataset.theme === name));
    const item = themes.find(t => t[0] === name);
    $("activeThemeLabel").textContent = "ธีม: " + (item?.[1] || "No12 Flame");
    localStorage.setItem("no12-theme", name);
    drawCurve();
  }
  function renderThemes() {
    const host = $("themeStrip"); host.innerHTML = "";
    themes.forEach(([id,name,color]) => {
      const b = document.createElement("button"); b.type = "button"; b.className = "theme-btn"; b.dataset.theme = id;
      b.innerHTML = '<span class="theme-swatch"></span><span></span>';
      b.querySelector(".theme-swatch").style.background = color;
      b.querySelector("span:last-child").textContent = name;
      b.addEventListener("click", () => setTheme(id)); host.appendChild(b);
    });
    setTheme(localStorage.getItem("no12-theme") || "flame");
  }

  function renderBands() {
    const host = $("bandsContainer"); host.innerHTML = "";
    const list = modes[bandCount];
    list.forEach(freq => {
      const index = frequencies.indexOf(freq);
      const value = index >= 0 ? gains[index] : interpolateGain(freq);
      const col = document.createElement("div"); col.className = "band-col";
      const val = document.createElement("div"); val.className = "band-val"; val.textContent = dbText(value);
      const wrap = document.createElement("div"); wrap.className = "v-slider-wrap";
      const slider = document.createElement("input"); slider.type = "range"; slider.className = "v-slider";
      slider.min = "-12"; slider.max = "12"; slider.step = "0.5"; slider.value = String(value);
      slider.setAttribute("aria-label", freq + " Hz");
      slider.addEventListener("input", () => {
        const v = Number(slider.value); val.textContent = dbText(v);
        const ix = frequencies.indexOf(freq);
        if (ix >= 0) gains[ix] = v;
        else {
          const nearest = frequencies.reduce((a,b) => Math.abs(b-freq) < Math.abs(a-freq) ? b : a);
          gains[frequencies.indexOf(nearest)] = v;
        }
        activePreset = "กำหนดเอง"; $("activePresetLabel").textContent = "พรีเซ็ตปัจจุบัน: กำหนดเอง";
        drawCurve(); syncNative(); persist(); renderAdjustmentStatus();
      });
      wrap.appendChild(slider);
      const label = document.createElement("div"); label.className = "band-freq"; label.textContent = freq >= 1000 ? (freq/1000).toFixed(freq%1000 ? 1 : 0)+"k" : String(freq);
      col.append(val,wrap,label); host.appendChild(col);
    });
    drawCurve(); renderAdjustmentStatus();
  }
  function interpolateGain(freq) {
    let best = 0, dist = Infinity;
    frequencies.forEach((f,i) => { const d = Math.abs(Math.log(f/freq)); if (d < dist) {dist=d; best=i;} });
    return gains[best] || 0;
  }
  function renderAdjustmentStatus() {
    const summary=$("adjustmentSummary"), bands=$("adjustmentBandStatus"), controls=$("adjustmentControlStatus");
    if(!summary||!bands||!controls)return;
    const changed=gains.filter(v=>Math.abs(Number(v))>.001).length;
    summary.innerHTML="";
    [
      ["EQ",enabled?"เปิด":"ปิด"],
      ["พรีเซ็ต",activePreset],
      ["แบนด์",bandCount+" ย่าน"],
      ["ค่าที่เปลี่ยน",changed+" / 31"]
    ].forEach(([label,value])=>{
      const box=document.createElement("div");box.className="stat-box";
      const l=document.createElement("div");l.className="stat-label";l.textContent=label;
      const v=document.createElement("div");v.className="stat-num";v.textContent=value;
      box.append(l,v);summary.appendChild(box);
    });
    bands.innerHTML="";
    const grid=document.createElement("div");grid.className="adjustment-grid";
    frequencies.forEach((freq,i)=>{
      const value=Number(gains[i])||0, row=document.createElement("div");
      row.className="adjustment-row"+(Math.abs(value)>.001?" changed":"");
      const name=document.createElement("span");name.className="name";name.textContent=freq+" Hz";
      const val=document.createElement("span");val.className="value";val.textContent=dbText(value);
      row.append(name,val);grid.appendChild(row);
    });
    bands.appendChild(grid);
    controls.innerHTML="";
    const balance=Number($("balanceSlider").value);
    const rows=[
      ["Bass Boost",dbText($("bassBoostSlider").value)],
      ["Mid Boost",dbText($("midBoostSlider").value)],
      ["Treble Boost",dbText($("trebleBoostSlider").value)],
      ["Preamp",dbText($("preampSlider").value)],
      ["Master Gain",dbText($("masterGainSlider").value)],
      ["Master Boost",dbText($("masterBoostSlider").value)],
      ["Master รวม",dbText(Number($("masterGainSlider").value)+Number($("masterBoostSlider").value))],
      ["Balance",balance===0?"กลาง (0%)":(balance<0?"ซ้าย ":"ขว ")+Math.abs(balance)+"%"],
      ["Device Volume",$("deviceVolSlider").value+"%"],
      ["Low-pass Blend",subEnabled?"เปิด":"ปิด"],
      ["Sub Cutoff",$("subCutoffSlider").value+" Hz"],
      ["Sub Gain",dbText($("subGainSlider").value)]
    ];
    rows.forEach(([label,value])=>{
      const row=document.createElement("div");row.className="adjustment-row";
      const name=document.createElement("span");name.className="name";name.textContent=label;
      const val=document.createElement("span");val.className="value";val.textContent=value;
      row.append(name,val);controls.appendChild(row);
    });
    $("adjustmentStatusMode").textContent=enabled?"ค่าที่ตั้งอยู่ • EQ เปิด":"ค่าที่ตั้งอยู่ • EQ ปิด";
  }

  let playbackSpectrumValues = [];
  let playbackSpectrumActive = false;
  const spectrumBandCenters = Array.from({length:24},(_,i)=>20*Math.pow(20000/20,(i+0.5)/24));
  function drawCurve() {
    const canvas = $("eqCurveCanvas"); if (!canvas) return;
    const rect = canvas.getBoundingClientRect(), dpr = Math.max(1, window.devicePixelRatio || 1);
    if (rect.width < 2 || rect.height < 2) return;
    canvas.width = Math.max(1, Math.floor(rect.width*dpr)); canvas.height = Math.max(1, Math.floor(rect.height*dpr));
    const ctx = canvas.getContext("2d"); ctx.setTransform(dpr,0,0,dpr,0,0);
    const w=rect.width,h=rect.height,left=34,right=30,top=15,bottom=25;
    const plotW=w-left-right,plotH=h-top-bottom;
    ctx.clearRect(0,0,w,h);
    const xForHz=hz=>left+(Math.log10(Math.max(20,Math.min(20000,hz))/20)/3)*plotW;
    const yForDb=db=>top+(12-Math.max(-12,Math.min(12,db)))/24*plotH;
    const yForLevel=v=>top+(1-Math.max(0,Math.min(100,v))/100)*plotH;
    ctx.font="9px system-ui,sans-serif";ctx.textBaseline="middle";
    [-12,-6,0,6,12].forEach(db=>{
      const y=yForDb(db);ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(w-right,y);
      ctx.strokeStyle=db===0?"rgba(255,255,255,.34)":"rgba(180,195,215,.12)";ctx.lineWidth=db===0?1.3:1;ctx.stroke();
      ctx.fillStyle="rgba(190,202,220,.72)";ctx.textAlign="right";ctx.fillText((db>0?"+":"")+db,left-7,y);
    });
    [20,100,1000,10000,20000].forEach(hz=>{
      const x=xForHz(hz);ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,top+plotH);
      ctx.strokeStyle="rgba(180,195,215,.09)";ctx.lineWidth=1;ctx.stroke();
      ctx.fillStyle="rgba(190,202,220,.72)";ctx.textAlign="center";ctx.textBaseline="top";
      ctx.fillText(hz>=1000?(hz/1000)+"k":String(hz),x,top+plotH+6);
    });
    const accent=getComputedStyle(document.body).getPropertyValue("--accent-primary").trim()||"#ff6a2b";
    const secondary=getComputedStyle(document.body).getPropertyValue("--accent-secondary").trim()||"#ffb020";
    const eqPoints=[];
    for(let i=0;i<=180;i++){
      const hz=20*Math.pow(1000,i/180);
      const gain=interpolateGain(hz);
      eqPoints.push({x:xForHz(hz),y:yForDb(enabled?gain:0)});
    }
    const strokeSmooth=(points,color,width,glow)=>{
      if(points.length<2)return;
      ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);
      for(let i=1;i<points.length-1;i++){
        const midX=(points[i].x+points[i+1].x)/2,midY=(points[i].y+points[i+1].y)/2;
        ctx.quadraticCurveTo(points[i].x,points[i].y,midX,midY);
      }
      const last=points[points.length-1];ctx.lineTo(last.x,last.y);
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineJoin="round";ctx.lineCap="round";
      ctx.shadowColor=color;ctx.shadowBlur=glow;ctx.stroke();ctx.shadowBlur=0;
    };
    const fillPoints=eqPoints.concat([{x:left+plotW,y:yForDb(0)},{x:left,y:yForDb(0)}]);
    ctx.beginPath();ctx.moveTo(fillPoints[0].x,fillPoints[0].y);
    for(let i=1;i<fillPoints.length;i++)ctx.lineTo(fillPoints[i].x,fillPoints[i].y);
    ctx.closePath();ctx.fillStyle="rgba(255,255,255,.035)";ctx.fill();
    strokeSmooth(eqPoints,accent,2.6,8);
    // Captured spectrum is shown independently on a relative-level axis; it is not EQ-compensated.
    if(playbackSpectrumActive&&playbackSpectrumValues.length){
      // Native capture currently supplies seven real frequency-band levels.
      // Interpolate those measured bands on a logarithmic 20 Hz–20 kHz axis.
      const centers=spectrumBandCenters;
      const spectrumAtHz=hz=>{
        const logHz=Math.log(Math.max(20,Math.min(20000,hz)));
        if(logHz<=Math.log(centers[0]))return Number(playbackSpectrumValues[0])||0;
        if(logHz>=Math.log(centers[centers.length-1]))return Number(playbackSpectrumValues[centers.length-1])||0;
        for(let i=0;i<centers.length-1;i++){
          const a=Math.log(centers[i]),b=Math.log(centers[i+1]);
          if(logHz>=a&&logHz<=b){
            const t=(logHz-a)/(b-a),v0=Number(playbackSpectrumValues[i])||0,v1=Number(playbackSpectrumValues[i+1])||0;
            return v0+(v1-v0)*t;
          }
        }
        return 0;
      };
      const points=[];
      for(let i=0;i<=180;i++){
        const hz=20*Math.pow(1000,i/180);
        points.push({x:xForHz(hz),y:yForLevel(spectrumAtHz(hz))});
      }
      const gradient=ctx.createLinearGradient(0,top,0,top+plotH);
      gradient.addColorStop(0,secondary);gradient.addColorStop(1,"rgba(34,211,238,.75)");
      strokeSmooth(points,gradient,2,5);
    }
    ctx.textBaseline="alphabetic";ctx.textAlign="left";ctx.font="9px system-ui,sans-serif";
    ctx.fillStyle=accent;ctx.fillText("EQ (dB)",left,10);
    ctx.fillStyle=secondary;ctx.textAlign="right";ctx.fillText(playbackSpectrumActive?"Spectrum • ระดับสัมพัทธ์":"Spectrum • รอจับเสียง",w-right,10);
  }
  function renderPresets() {
    const host=$("presetGrid");host.innerHTML="";
    Object.keys(presets).forEach(name=>{
      const b=document.createElement("button");b.type="button";b.className="preset-chip"+(name===activePreset?" active":"");b.textContent=name;
      b.addEventListener("click",()=>applyPreset(name));host.appendChild(b);
    });
  }
  function applyPreset(name) {
    gains=presets[name].slice();activePreset=name;
    $("activePresetLabel").textContent="พรีเซ็ตปัจจุบัน: "+name;
    renderBands();renderPresets();syncNative();persist();renderAdjustmentStatus();notify("ใช้พรีเซ็ต "+name+" แล้ว");
  }
  function setMode(n) {
    bandCount=Number(n);
    document.querySelectorAll("[data-bands]").forEach(b=>b.classList.toggle("active",Number(b.dataset.bands)===bandCount));
    renderBands();persist();
  }
  function persist() {
    try { localStorage.setItem("no12-eq-state",JSON.stringify({gains,bandCount,activePreset,enabled,customPreset:presets["กำหนดเอง"]||null,
      bass:$("bassBoostSlider")?.value,mid:$("midBoostSlider")?.value,treble:$("trebleBoostSlider")?.value,
      preamp:$("preampSlider")?.value,master:$("masterGainSlider")?.value,boost:$("masterBoostSlider")?.value,
      balance:$("balanceSlider")?.value,device:$("deviceVolSlider")?.value,sub:subEnabled,cutoff:$("subCutoffSlider")?.value,subGain:$("subGainSlider")?.value})); } catch (_) {}
  }
  function restore() {
    try {
      const s=JSON.parse(localStorage.getItem("no12-eq-state")||"null");if(!s)return;
      if(Array.isArray(s.customPreset)&&s.customPreset.length===31)presets["กำหนดเอง"]=s.customPreset.map(v=>Math.max(-12,Math.min(12,Number(v)||0)));
      if(Array.isArray(s.gains)&&s.gains.length===31)gains=s.gains.map(v=>Math.max(-12,Math.min(12,Number(v)||0)));
      if(modes[s.bandCount])bandCount=s.bandCount;
      activePreset=s.activePreset||"กำหนดเอง";enabled=s.enabled!==false;
      const map={bassBoostSlider:"bass",midBoostSlider:"mid",trebleBoostSlider:"treble",preampSlider:"preamp",masterGainSlider:"master",masterBoostSlider:"boost",balanceSlider:"balance",deviceVolSlider:"device",subCutoffSlider:"cutoff",subGainSlider:"subGain"};
      Object.entries(map).forEach(([id,key])=>{if(s[key]!==undefined&&$(id))$(id).value=s[key];});
      subEnabled=!!s.sub;$("subToggle").checked=subEnabled;
    } catch (_) {}
  }

  function updatePower() {
    const b=$("powerToggleBtn");b.classList.toggle("off",!enabled);b.textContent=enabled?"ปิดใช้งาน EQ":"เปิดใช้งาน EQ";
    $("engineDot").classList.toggle("off",!enabled);
    $("engineModeLabel").textContent=enabled?"In-app EQ • ทดสอบในแอป":"EQ Bypassed";
    syncNative();persist();renderAdjustmentStatus();
  }
  function wireSlider(id,out,format) {
    const el=$(id);if(!el)return;
    const update=()=>{if($(out))$(out).textContent=format(Number(el.value));};
    el.addEventListener("input",()=>{update();syncNative();persist();renderAdjustmentStatus();});
    update();
  }

  function ensureAudio() {
    if(audio && audio.state!=="closed") return audio;
    const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)throw new Error("เบราว์เซอร์ไม่รองรับ Web Audio");
    audio=new Ctx();
    const input=audio.createGain(), pre=audio.createGain(), low=audio.createBiquadFilter(), mid=audio.createBiquadFilter(), high=audio.createBiquadFilter();
    low.type="lowshelf";low.frequency.value=120;mid.type="peaking";mid.frequency.value=1000;mid.Q.value=.8;high.type="highshelf";high.frequency.value=5000;
    const eqFilters=frequencies.map(f=>{const n=audio.createBiquadFilter();n.type="peaking";n.frequency.value=f;n.Q.value=1.15;return n;});
    const sub=audio.createBiquadFilter();sub.type="lowpass";sub.frequency.value=Number($("subCutoffSlider").value);
    const subGain=audio.createGain();subGain.gain.value=0;
    const mix=audio.createGain();
    const panner=typeof audio.createStereoPanner==="function"?audio.createStereoPanner():null;
    const comp=audio.createDynamicsCompressor(), analyser=audio.createAnalyser();
    analyser.fftSize=2048;comp.threshold.value=-3;comp.knee.value=6;comp.ratio.value=8;comp.attack.value=.003;comp.release.value=.15;
    input.connect(pre);pre.connect(low);low.connect(mid);mid.connect(high);
    let last=high;eqFilters.forEach(f=>{last.connect(f);last=f;});
    last.connect(mix);last.connect(sub);sub.connect(subGain);subGain.connect(mix);
    if(panner){mix.connect(panner);panner.connect(comp);}else{mix.connect(comp);}
    comp.connect(analyser);analyser.connect(audio.destination);
    nodes={input,pre,low,mid,high,eqFilters,sub,subGain,mix,panner,comp,analyser};
    applyAudioSettings();return audio;
  }
  function applyAudioSettings() {
    if(!nodes||!audio)return;
    const now=audio.currentTime, on=enabled;
    nodes.pre.gain.setTargetAtTime(on?Math.pow(10,Number($("preampSlider").value)/20):1,now,.03);
    nodes.low.gain.setTargetAtTime(on?Number($("bassBoostSlider").value):0,now,.03);
    nodes.mid.gain.setTargetAtTime(on?Number($("midBoostSlider").value):0,now,.03);
    nodes.high.gain.setTargetAtTime(on?Number($("trebleBoostSlider").value):0,now,.03);
    nodes.eqFilters.forEach((f,i)=>f.gain.setTargetAtTime(on?gains[i]:0,now,.03));
    nodes.mix.gain.setTargetAtTime(on?Math.pow(10,(Number($("masterGainSlider").value)+Number($("masterBoostSlider").value))/20):1,now,.03);
    if(nodes.panner)nodes.panner.pan.setTargetAtTime(Number($("balanceSlider").value)/100,now,.03);
    nodes.sub.frequency.setTargetAtTime(Number($("subCutoffSlider").value),now,.03);
    nodes.subGain.gain.setTargetAtTime(on&&subEnabled?Math.pow(10,Number($("subGainSlider").value)/20):0,now,.03);
  }
  function updateMeter() {
    if(!nodes||!toneOn)return;
    const data=new Float32Array(nodes.analyser.fftSize);nodes.analyser.getFloatTimeDomainData(data);
    let p=0;for(let i=0;i<data.length;i++)p=Math.max(p,Math.abs(data[i]));
    const db=p>0?20*Math.log10(p):-60;peak=Math.max(-60,db);maxPeak=Math.max(maxPeak,peak);
    let near=0;for(let i=0;i<data.length;i++)if(Math.abs(data[i])>.98)near++;
    if(near)clipped+=near;
    $("peakDbVal").textContent=peak.toFixed(1)+" dB";$("maxPeakVal").textContent=maxPeak.toFixed(1)+" dB";
    $("clipPctVal").textContent=(near/data.length*100).toFixed(1)+"%";$("clipCountLabel").textContent="Clipped: "+clipped;
    $("clipMeterBar").style.width=Math.min(100,Math.max(0,(db+60)/60*100))+"%";
    $("clipAlertBox").classList.toggle("hot",db>-1||near>0);
    $("clipAlertBox").firstElementChild.textContent=(db>-1||near>0)?"สถานะสัญญาณ: ระดับสูง อาจเกิดคลิปปิง":"สถานะสัญญาณ: ปกติ (ไม่เกิน 0 dBFS)";
    meterFrame=requestAnimationFrame(updateMeter);
  }
  async function toggleTone() {
    try {
      const ctx=ensureAudio();await ctx.resume();
      if(toneOn){toneOsc.stop();toneOsc=null;toneOn=false;cancelAnimationFrame(meterFrame);$("testToneBtn").textContent="เริ่มเสียงทดสอบ (60 Hz)";notify("หยุดเสียงทดสอบแล้ว");return;}
      toneOsc=ctx.createOscillator();toneGain=ctx.createGain();toneOsc.type="sine";toneOsc.frequency.value=60;toneGain.gain.value=.12;
      toneOsc.connect(toneGain);toneGain.connect(nodes.input);toneOsc.start();toneOn=true;
      $("testToneBtn").textContent="หยุดเสียงทดสอบ";notify("กำลังเล่นเสียงทดสอบ 60 Hz");updateMeter();
    } catch(e){notify(e.message||"เริ่มเสียงทดสอบไม่สำเร็จ");}
  }


  let capturePolling = false, captureTimer = null, captureStarting = false;
  function setMusicStatus(message, live=false) {
    const label=$("musicStatusText"), dot=$("musicStatusDot");
    if(label)label.textContent=message;
    if(dot)dot.classList.toggle("live",!!live);
  }
  const spectrumSmooth = new Array(48).fill(0);
  const spectrumPeak = new Array(48).fill(0);
  const spectrumPeakAt = new Array(48).fill(0);
  function drawMusicSpectrum(values, hasSignal) {
    const canvas=$("musicSpectrumCanvas");
    if(!canvas)return;
    const rect=canvas.getBoundingClientRect();
    if(rect.width<2||rect.height<2)return;
    const dpr=Math.max(1,window.devicePixelRatio||1);
    const width=Math.round(rect.width*dpr),height=Math.round(rect.height*dpr);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    const ctx=canvas.getContext("2d");
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const w=rect.width,h=rect.height,left=9,right=9,top=12,bottom=25;
    const plotW=w-left-right,plotH=h-top-bottom;
    ctx.clearRect(0,0,w,h);
    const accent=getComputedStyle(document.body).getPropertyValue("--accent-primary").trim()||"#ff6a2b";
    const secondary=getComputedStyle(document.body).getPropertyValue("--accent-secondary").trim()||"#ffb020";
    const now=performance.now(),count=48,minHz=20,maxHz=20000;
    const source=Array.isArray(values)?values:[];
    const bandCenters=spectrumBandCenters;
    const sampleAtHz=(hz)=>{
      if(!source.length)return 0;
      const x=Math.log(Math.max(minHz,Math.min(maxHz,hz)));
      if(x<=Math.log(bandCenters[0]))return Math.max(0,Math.min(100,Number(source[0])||0));
      if(x>=Math.log(bandCenters[bandCenters.length-1]))return Math.max(0,Math.min(100,Number(source[source.length-1])||0));
      for(let j=0;j<bandCenters.length-1;j++){
        const a=Math.log(bandCenters[j]),b=Math.log(bandCenters[j+1]);
        if(x>=a&&x<=b){
          const t=(x-a)/(b-a),v0=Number(source[j])||0,v1=Number(source[j+1])||0;
          return Math.max(0,Math.min(100,v0*(1-t)+v1*t));
        }
      }
      return 0;
    };
    // Fine columns are interpolated from the real FFT bands; no synthetic motion is added.
    ctx.lineWidth=1;ctx.strokeStyle="rgba(180,195,215,.12)";
    for(let k=1;k<=3;k++){const y=top+plotH*k/4;ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(w-right,y);ctx.stroke();}
    const gap=Math.max(1,Math.min(2.2,plotW/(count*9)));
    const barW=(plotW-gap*(count-1))/count;
    for(let i=0;i<count;i++){
      const hz=minHz*Math.pow(maxHz/minHz,(i+.5)/count);
      let raw=hasSignal?sampleAtHz(hz):0;
      if(hasSignal&&enabled&&Array.isArray(gains)&&gains.length){
        const pos=Math.max(0,Math.min(1,Math.log(Math.max(hz,30)/30)/Math.log(16000/30)));
        const idx=Math.max(0,Math.min(gains.length-1,Math.round(pos*(gains.length-1))));
        const eqDb=Math.max(-18,Math.min(18,Number(gains[idx])||0));
        const sourceDb=(raw/100)*60-72;
        raw=Math.max(0,Math.min(100,((sourceDb+eqDb+72)/60)*100));
      }
      const attack=.34,release=.13;
      spectrumSmooth[i]+=(raw-spectrumSmooth[i])*(raw>spectrumSmooth[i]?attack:release);
      if(spectrumSmooth[i]>=spectrumPeak[i]){spectrumPeak[i]=spectrumSmooth[i];spectrumPeakAt[i]=now;}
      else if(now-spectrumPeakAt[i]>520){spectrumPeak[i]=Math.max(spectrumSmooth[i],spectrumPeak[i]-.9);}
      const barH=Math.max(1.5,(spectrumSmooth[i]/100)*plotH);
      const x=left+i*(barW+gap),y=top+plotH-barH;
      const grad=ctx.createLinearGradient(0,y,0,top+plotH);
      grad.addColorStop(0,"#fb7185");
      grad.addColorStop(.32,secondary);
      grad.addColorStop(1,accent);
      ctx.save();
      ctx.shadowColor=accent;ctx.shadowBlur=barH>5?7:2;
      ctx.fillStyle=grad;
      const radius=Math.min(barW/2,Math.max(1,barW*.48),barH/2);
      ctx.beginPath();
      if(ctx.roundRect)ctx.roundRect(x,y,barW,barH,radius);
      else ctx.rect(x,y,barW,barH);
      ctx.fill();ctx.restore();
      const peakY=top+plotH-(spectrumPeak[i]/100)*plotH;
      ctx.fillStyle="rgba(255,255,255,.78)";
      ctx.fillRect(x,Math.max(top,peakY-1),barW,1.4);
    }
    ctx.fillStyle="rgba(190,202,220,.72)";ctx.textAlign="center";
    ctx.textBaseline="top";ctx.font="9px system-ui,sans-serif";
    [0,6,12,18,24,30,36,42,47].forEach(index=>{
      const hz=minHz*Math.pow(maxHz/minHz,(index+.5)/count);
      const label=hz>=1000?(hz/1000).toFixed(hz>=9500?0:1).replace(".0","")+"k":String(Math.round(hz));
      const x=left+index*(barW+gap)+barW/2;
      ctx.fillText(label,x,h-top+plotH+7);
    });
  }
  async function pollPlaybackCapture() {
    if(!capturePolling)return;
    const plugin=getPlugin();
    try {
      if(!plugin?.getVisualizerData)throw new Error("ไม่พบระบบอ่านคลื่นเสียงใน APK");
      const result=await plugin.getVisualizerData();
      const values=Array.isArray(result?.spectrum)?result.spectrum:[];
      const active=!!result?.active;
      const signal=active&&values.some(v=>Number(v)>=2);
      playbackSpectrumValues=values.slice(0,24);
      playbackSpectrumActive=signal;
      drawCurve();
      drawMusicSpectrum(values,signal);
      setMusicStatus(!active?"ระบบจับเสียงหยุดทำงาน":signal?"กำลังเล่นเพลง • พบสัญญาณเสียง":"กำลังจับเสียง • รอเพลงเล่น",signal);
      if(!active){capturePolling=false;clearTimeout(captureTimer);$("startMusicCaptureBtn").disabled=false;$("stopMusicCaptureBtn").disabled=true;}
    } catch(err) {
      setMusicStatus("อ่านสัญญาณเสียงไม่ได้");
      console.warn("[No12] Visualizer polling failed",err);
    }
    if(capturePolling)captureTimer=setTimeout(pollPlaybackCapture,100);
  }
  async function startPlaybackCapture() {
    if(captureStarting||capturePolling)return;
    const plugin=getPlugin();
    if(!plugin?.startPlaybackCapture){setMusicStatus("ต้องติดตั้ง APK ที่รองรับจับเสียงภายใน");notify("ไม่พบ Native Internal Audio Capture");return;}
    captureStarting=true;$("startMusicCaptureBtn").disabled=true;setMusicStatus("กำลังขออนุญาตจับเสียงภายใน...");
    try {
      await plugin.startPlaybackCapture();
      capturePolling=true;$("stopMusicCaptureBtn").disabled=false;
      $("musicCaptureHint").textContent="อนุญาตหน้าต่างจับเสียงของ Android แล้วเปิดเพลงจากแอปที่ต้องการ";
      pollPlaybackCapture();
    } catch(err) {
      $("startMusicCaptureBtn").disabled=false;$("stopMusicCaptureBtn").disabled=true;
      setMusicStatus("ไม่ได้รับอนุญาตจับเสียงภายในหรือเริ่มไม่สำเร็จ");
      notify(err?.message||"เริ่มจับเสียงภายในไม่สำเร็จ");
    } finally {captureStarting=false;}
  }
  async function stopPlaybackCapture() {
    capturePolling=false;clearTimeout(captureTimer);
    try {const plugin=getPlugin();if(plugin?.stopPlaybackCapture)await plugin.stopPlaybackCapture();}catch(err){console.warn("[No12] Stop capture failed",err);}
    playbackSpectrumValues=[];playbackSpectrumActive=false;drawCurve();
    drawMusicSpectrum([],false);setMusicStatus("หยุดจับเสียงภายในแล้ว");
    $("startMusicCaptureBtn").disabled=false;$("stopMusicCaptureBtn").disabled=true;
  }

  function init() {
    restore();renderThemes();renderPresets();renderBands();
    document.querySelectorAll("[data-bands]").forEach(b=>b.addEventListener("click",()=>setMode(b.dataset.bands)));
    $("powerToggleBtn").addEventListener("click",()=>{enabled=!enabled;updatePower();applyAudioSettings();});
    $("resetEqBtn").addEventListener("click",()=>applyPreset("Flat"));
    $("saveCustomBtn").addEventListener("click",()=>{presets["กำหนดเอง"]=gains.slice();activePreset="กำหนดเอง";renderPresets();persist();notify("บันทึกค่ากำหนดเองแล้ว");});
    $("resetPeakBtn").addEventListener("click",()=>{peak=-60;maxPeak=-60;clipped=0;$("peakDbVal").textContent="-60.0 dB";$("maxPeakVal").textContent="-60.0 dB";$("clipCountLabel").textContent="Clipped: 0";});
    $("testToneBtn").addEventListener("click",toggleTone);
    $("startMusicCaptureBtn")?.addEventListener("click",startPlaybackCapture);
    $("stopMusicCaptureBtn")?.addEventListener("click",stopPlaybackCapture);
    $("subToggle").addEventListener("change",()=>{subEnabled=$("subToggle").checked;applyAudioSettings();persist();renderAdjustmentStatus();});
    wireSlider("bassBoostSlider","bassBoostVal",dbText);wireSlider("midBoostSlider","midBoostVal",dbText);wireSlider("trebleBoostSlider","trebleBoostVal",dbText);
    wireSlider("preampSlider","preampVal",dbText);wireSlider("masterGainSlider","masterGainVal",dbText);wireSlider("masterBoostSlider","masterBoostVal",dbText);
    wireSlider("balanceSlider","balanceVal",v=>v===0?"กลาง (0%)":(v<0?"ซ้าย ":"ขว ")+Math.abs(v)+"%");
    wireSlider("deviceVolSlider","deviceVolVal",v=>v+"%");wireSlider("subCutoffSlider","subCutoffVal",v=>v+" Hz");wireSlider("subGainSlider","subGainVal",v=>"+"+Number(v).toFixed(1)+" dB");
    ["bassBoostSlider","midBoostSlider","trebleBoostSlider","preampSlider","masterGainSlider","masterBoostSlider","subCutoffSlider","subGainSlider"].forEach(id=>$(id).addEventListener("input",applyAudioSettings));
    $("balanceSlider").addEventListener("input",applyAudioSettings);
    $("deviceVolSlider").addEventListener("input",()=>{const plugin=getPlugin();if(plugin?.setDeviceVolume)Promise.resolve(plugin.setDeviceVolume({percent:Number($("deviceVolSlider").value)})).catch(err=>console.warn("[No12] Device volume update failed",err));});
    $("refreshSessionBtn").addEventListener("click",async()=>{
      const plugin=getPlugin();
      try{
        if(!plugin?.getSessionInfo)throw new Error("Native session API unavailable");
        const info=await plugin.getSessionInfo();
        $("sessionStatusText").textContent="Native session: "+(info.packageName||"ไม่ทราบแอป")+" • ID "+(info.sessionId||0)+" • "+(info.sessionCount||0)+" sessions";
        notify("อ่านสถานะเซสชัน Android แล้ว");
      }catch(_){
        $("sessionStatusText").textContent="ไม่พบข้อมูลเซสชันเสียง Android • EQ ทดสอบได้เฉพาะภายในแอป";
        notify("ไม่พบข้อมูลเซสชันเสียงจาก Android");
      }
    });
    const volumePlugin=getPlugin();
    if(volumePlugin?.getDeviceVolume){
      Promise.resolve(volumePlugin.getDeviceVolume()).then(result=>{
        const pct=Math.max(0,Math.min(100,Number(result?.percent)));
        if(Number.isFinite(pct)){$("deviceVolSlider").value=String(pct);$("deviceVolVal").textContent=pct+"%";persist();}
      }).catch(err=>console.warn("[No12] Could not read device volume",err));
    }
    window.addEventListener("resize",drawCurve);
    updatePower();applyAudioSettings();renderAdjustmentStatus();
    if(!getPlugin()) $("sessionStatusText").textContent="No12 DSP • EQ ใช้กับเสียงทดสอบภายในแอป";
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();