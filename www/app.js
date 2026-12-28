// Instrument EQ mode: independent instrument profiles mapped into the existing native 31-band PEQ stage.
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const frequencies = [20,25,31.5,40,50,63,80,100,125,160,200,250,315,400,500,630,800,1000,1250,1600,2000,2500,3150,4000,5000,6300,8000,10000,12500,16000,20000];
  const modes = {31: frequencies, 15: [25,40,63,100,160,250,400,630,1000,1600,2500,4000,6300,10000,16000], 10: [31.5,63,125,250,500,1000,2000,4000,8000,16000]};
  const themes = [
    ["flame","Thanadon Flame","#ff6a2b"],["cyber","Cyber Neon","#00e5ff"],
    ["aurora","Aurora Pulse","#10b981"],["crimson","Crimson Drift","#f43f5e"],
    ["violet","Violet Synth","#a855f7"],["solar","Solar Gold","#facc15"],
    ["ocean","Ocean Blue","#3b82f6"],["mint","Mint Fresh","#34d399"],
    ["rose","Rose Pink","#fb7185"],["amethyst","Amethyst","#8b5cf6"],
    ["ruby","Ruby Fire","#dc2626"],["arctic","Arctic Silver","#94a3b8"],
    ["ice","Glacier Ice","#38bdf8"],["lime","Electric Lime","#84cc16"],["copper","Copper Glow","#c08457"],
    ["sapphire","Sapphire","#2563eb"],["berry","Wild Berry","#be185d"],["teal","Deep Teal","#0d9488"],
    ["indigo","Indigo Night","#6366f1"],["coral","Coral Sunset","#fb7185"],["emerald","Emerald","#059669"],
    ["lavender","Lavender Mist","#a78bfa"],["icefire","Ice & Fire","#06b6d4"],["mono","Monochrome","#e5e7eb"]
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
  let fullEqMode = false;
  // Ten independently editable parametric filters. Their combined RBJ response
  // is evaluated at the 31 native DSP EQ centers for Android's DynamicsProcessing.
  const DEFAULT_PEQ_BANDS = [
    {freq:87.7,q:1,gain:0,type:"Bell",enabled:true},
    {freq:250,q:1,gain:0,type:"Bell",enabled:true},
    {freq:650,q:1,gain:0,type:"Bell",enabled:true},
    {freq:2400,q:1,gain:0,type:"Bell",enabled:true},
    {freq:40,q:1,gain:0,type:"Bell",enabled:true},
    {freq:1000,q:1,gain:0,type:"Bell",enabled:true},
    {freq:5000,q:1,gain:0,type:"Bell",enabled:true},
    {freq:8000,q:1,gain:0,type:"Bell",enabled:true},
    {freq:12000,q:1,gain:0,type:"Bell",enabled:true},
    {freq:16000,q:1,gain:0,type:"Bell",enabled:true}
  ];
  let peqBands = DEFAULT_PEQ_BANDS.map(band=>({...band}));
  let peqBandCount = 10;
  let peqSelectedBand = 0, peqDragPointer = null;
  let peak = -60, maxPeak = -60, clipped = 0, audio = null, nodes = null, toneOn = false, toneOsc = null, toneGain = null, meterFrame = 0;
  let subEnabled = false;

  let bassProfile = "off", bassProfileAmount = 50;
  const bassProfileNames = {off:"ปิด",deep:"เบสลึก",soft:"เบสนิ่ม",sub:"ซับนุ่มลึก"};
  function bassProfileGainAtHz(hz) {
    if (bassProfile === "off" || bassProfileAmount <= 0) return 0;
    const amount = bassProfileAmount / 100;
    const octave = Math.log2(hz);
    if (bassProfile === "deep") {
      // Deep bass: broad, controlled emphasis centered at 42 Hz.
      const d = (octave - Math.log2(42)) / 0.78;
      return 3.2 * amount * Math.exp(-0.5 * d * d);
    }
    if (bassProfile === "sub") {
      // Soft subwoofer contour: warm 20–120 Hz band, centered at 48 Hz.
      // Gently restrain infrasonic content below 24 Hz and avoid muddy upper bass.
      const body = Math.exp(-0.5 * Math.pow((octave - Math.log2(48)) / 0.68, 2));
      const infra = Math.exp(-0.5 * Math.pow((octave - Math.log2(20)) / 0.42, 2));
      return amount * (2.6 * body - 1.5 * infra);
    }
    // Soft bass: rounded mid-bass emphasis with a small sub-rumble restraint.
    const body = Math.exp(-0.5 * Math.pow((octave - Math.log2(92)) / 0.82, 2));
    const rumble = Math.exp(-0.5 * Math.pow((octave - Math.log2(25)) / 0.52, 2));
    return amount * (2.4 * body - 1.2 * rumble);
  }
  // Keep legacy Graphic EQ voicing separate from PEQ: PEQ gain must remain
  // calibrated in dB and must not be multiplied by the legacy response scale.
  const EQ_RESPONSE_SCALE = 1.0;
  const TONE_RESPONSE_SCALE = 1.0;
  const SUB_RESPONSE_SCALE = 0.5;
  const PEQ_SAMPLE_RATE = 48000;
  const PEQ_MIN_GAIN = -15, PEQ_MAX_GAIN = 15;
  const PEQ_MIN_Q = 0.3, PEQ_MAX_Q = 10;

  function peqFrequencyToSlider(hz) {
    const f=Math.max(20,Math.min(20000,Number(hz)||20));
    return Math.round(Math.log(f/20)/Math.log(1000)*1000);
  }
  function peqSliderToFrequency(position) {
    const p=Math.max(0,Math.min(1000,Number(position)||0))/1000;
    return 20*Math.pow(1000,p);
  }
  function peqBandCoefficients(band) {
    const fs=PEQ_SAMPLE_RATE;
    const f=Math.max(20,Math.min(20000,Number(band.freq)||20));
    const q=Math.max(PEQ_MIN_Q,Math.min(PEQ_MAX_Q,Number(band.q)||1));
    const db=Math.max(PEQ_MIN_GAIN,Math.min(PEQ_MAX_GAIN,Number(band.gain)||0));
    const A=Math.pow(10,db/40), w0=2*Math.PI*f/fs;
    const cw=Math.cos(w0), sw=Math.sin(w0);
    const type=band.type||"Bell";
    let b0,b1,b2,a0,a1,a2;
    if(type==="Low Shelf" || type==="High Shelf") {
      const S=1;
      const alpha=sw/2*Math.sqrt((A+1/A)*(1/S-1)+2);
      const beta=2*Math.sqrt(A)*alpha;
      if(type==="Low Shelf") {
        b0=A*((A+1)-(A-1)*cw+beta);
        b1=2*A*((A-1)-(A+1)*cw);
        b2=A*((A+1)-(A-1)*cw-beta);
        a0=(A+1)+(A-1)*cw+beta;
        a1=-2*((A-1)+(A+1)*cw);
        a2=(A+1)+(A-1)*cw-beta;
      } else {
        b0=A*((A+1)+(A-1)*cw+beta);
        b1=-2*A*((A-1)+(A+1)*cw);
        b2=A*((A+1)+(A-1)*cw-beta);
        a0=(A+1)-(A-1)*cw+beta;
        a1=2*((A-1)-(A+1)*cw);
        a2=(A+1)-(A-1)*cw-beta;
      }
    } else {
      const alpha=sw/(2*q);
      b0=1+alpha*A; b1=-2*cw; b2=1-alpha*A;
      a0=1+alpha/A; a1=-2*cw; a2=1-alpha/A;
    }
    if(!Number.isFinite(a0)||Math.abs(a0)<1e-12)return [1,0,0,1,0,0];
    return [b0/a0,b1/a0,b2/a0,1,a1/a0,a2/a0];
  }
  function peqBandResponse(band,hz) {
    if(!band || band.enabled===false || !(hz>0) || !(band.freq>0))return 0;
    const [b0,b1,b2,,a1,a2]=peqBandCoefficients(band);
    const w=2*Math.PI*Math.min(hz,PEQ_SAMPLE_RATE*0.499)/PEQ_SAMPLE_RATE;
    const c1=Math.cos(w),s1=Math.sin(w),c2=Math.cos(2*w),s2=Math.sin(2*w);
    const nr=b0+b1*c1+b2*c2,ni=-(b1*s1+b2*s2);
    const dr=1+a1*c1+a2*c2,di=-(a1*s1+a2*s2);
    const numerator=Math.hypot(nr,ni),denominator=Math.hypot(dr,di);
    if(!(numerator>0)||!(denominator>0))return 0;
    const db=20*Math.log10(numerator/denominator);
    return Number.isFinite(db)?Math.max(-36,Math.min(36,db)):0;
  }
  function peqResponseAt(hz) {
    return peqBands.slice(0,peqBandCount).reduce((sum,band)=>sum+peqBandResponse(band,hz),0);
  }

  // Instrument EQ: one simple amount control per selected instrument profile.
  // These are fixed broad tonal curves; overlapping instruments may also be affected.
  const INSTRUMENT_CURVES = {
    // Each profile has a deliberately distinct broad tonal fingerprint.
    // The single Gain slider scales this contour; it is not source separation.
    kick:[[55,0.85,1.2],[95,1,0.65],[280,1.15,-0.75],[3200,1,0.8]],
    snare:[[180,1,1.05],[500,1.3,-0.75],[2200,1,1.15],[7500,0.9,0.65]],
    bass:[[45,0.85,1.15],[140,1,0.65],[400,1.1,-0.8],[1100,1,0.65],[2600,1,0.35]],
    hihat:[[350,1,-0.55],[6500,0.9,1.05],[10500,0.8,0.95]],
    cymbals:[[220,1,-0.45],[4200,1,0.8],[9000,0.85,1.05],[14000,0.8,0.55]],
    electricGuitar:[[180,1,-0.65],[700,1,0.65],[2400,0.9,1.1],[5200,1,-0.45]],
    acousticGuitar:[[110,0.9,0.7],[280,1,-0.55],[3200,0.95,0.9],[8000,0.85,0.7]],
    piano:[[90,0.9,0.65],[450,1,-0.35],[2800,1,0.75],[9500,0.85,0.65]],
    vocals:[[160,0.9,0.75],[450,1.1,-0.45],[2800,0.9,1.15],[10000,0.85,0.7]]
  };
  const INSTRUMENT_DESCRIPTIONS = {
    kick:"เน้นแรงกระแทกและน้ำหนักลูกกระเดื่อง พร้อมลดความขุ่น",
    snare:"เพิ่มเนื้อกลองและเสียงแตกชัด พร้อมคุมเสียงก้อง",
    bass:"เพิ่มฐานเสียงต่ำและความชัดของโน้ต ลดเสียงขุ่นช่วงต่ำกลาง",
    hihat:"เน้นประกายฉิ่งและความคมของปลายเสียง",
    cymbals:"เพิ่มประกายฉาบและหางเสียงสูง พร้อมลดเสียงทึบ",
    electricGuitar:"ดันย่านกัด/พุ่งของกีตาร์ไฟฟ้า พร้อมคุมความขุ่นและความแหลมบาด",
    acousticGuitar:"เพิ่มเนื้อไม้และรายละเอียดสาย ให้เสียงโปร่งขึ้น",
    piano:"เพิ่มน้ำหนักคีย์และความชัดของหัวโน้ต โดยคงความเป็นธรรมชาติ",
    vocals:"ดันความชัดของคำร้อง เพิ่มเนื้อเสียงและลมหายใจ"
  };
  const INSTRUMENT_NAMES = {kick:"กลองทุ้ม (Kick)",snare:"สแนร์ (Snare)",bass:"เบส (Bass)",hihat:"ฉิ่ง / Hi-hat",cymbals:"ฉาบ (Cymbals)",electricGuitar:"กีตาร์ไฟฟ้า",acousticGuitar:"กีตาร์โปร่ง",piano:"เปียโน (Piano)",vocals:"เสียงร้อง (Vocals)"};
  let instrumentEqEnabled=false,instrumentEqSelected="kick";
  let instrumentEqProfiles=Object.fromEntries(Object.keys(INSTRUMENT_CURVES).map(key=>[key,0]));
  function instrumentEqResponseAt(hz) {
    if(!instrumentEqEnabled)return 0;
    // Mix every instrument profile together. The selected profile is only
    // the editing target; it must not be the only active EQ contour.
    return Object.keys(INSTRUMENT_CURVES).reduce((total,key)=>{
      const amount=Number(instrumentEqProfiles[key])||0;
      if(!amount)return total;
      const response=INSTRUMENT_CURVES[key].reduce((sum,[freq,q,shape])=>
        sum+peqBandResponse({freq,q,gain:shape*amount,enabled:true},hz),0);
      return total+response;
    },0);
  }
  function renderInstrumentEq() {
    const host=$("instrumentEqControls"),select=$("instrumentEqSelect"),toggle=$("instrumentEqEnabled");
    if(!host||!select)return;
    select.innerHTML="";
    Object.entries(INSTRUMENT_NAMES).forEach(([key,label])=>{const option=document.createElement("option");option.value=key;option.textContent=label;select.appendChild(option);});
    select.value=instrumentEqSelected;
    if(toggle)toggle.checked=instrumentEqEnabled;
    host.innerHTML="";
    const card=document.createElement("div");card.className="instrument-filter";
    const head=document.createElement("div");head.className="instrument-filter-head";
    const title=document.createElement("strong");title.textContent=INSTRUMENT_NAMES[instrumentEqSelected]||"Instrument";
    const output=document.createElement("output");output.textContent=(instrumentEqProfiles[instrumentEqSelected]>0?"+":"")+Number(instrumentEqProfiles[instrumentEqSelected]||0).toFixed(1)+" dB";
    head.append(title,output);card.appendChild(head);
    const description=document.createElement("div");description.className="instrument-profile-description";
    description.textContent=INSTRUMENT_DESCRIPTIONS[instrumentEqSelected]||"ปรับโทนเสียงของโปรไฟล์ที่เลือก";
    card.appendChild(description);
    const row=document.createElement("label");row.className="instrument-control";
    const line=document.createElement("span");line.className="instrument-control-line";
    const label=document.createElement("span");label.textContent="Gain";
    line.append(label);
    const input=document.createElement("input");input.type="range";input.min="-12";input.max="12";input.step="0.1";input.value=String(instrumentEqProfiles[instrumentEqSelected]||0);
    input.addEventListener("input",()=>{
      instrumentEqProfiles[instrumentEqSelected]=Number(input.value);
      output.textContent=(input.value>0?"+":"")+Number(input.value).toFixed(1)+" dB";
      applyInstrumentEqChange(false);
      scheduleSmoothPersist();
    });
    input.addEventListener("change",()=>{flushSmoothChanges();persist();});
    row.append(line,input);card.appendChild(row);host.appendChild(card);
    const status=$("instrumentEqStatus");if(status)status.textContent=instrumentEqEnabled?"Instrument EQ เปิด • ปรับ Gain ของโปรไฟล์ที่เลือก":"Instrument EQ ปิด • ค่าที่ตั้งไว้ยังถูกเก็บ";
  }
  function applyInstrumentEqChange(save=true) {
    applyAudioSettings();syncNative();renderAdjustmentStatus();
    if(save)persist();
    const status=$("instrumentEqStatus");if(status)status.textContent=instrumentEqEnabled?"Instrument EQ เปิด • ปรับ DSP แล้ว":"Instrument EQ ปิด • ค่าที่ตั้งไว้ยังถูกเก็บ";
  }
  function setupInstrumentEq() {
    $("instrumentEqSelect")?.addEventListener("change",event=>{instrumentEqSelected=INSTRUMENT_CURVES[event.target.value]?event.target.value:"kick";renderInstrumentEq();applyInstrumentEqChange();});
    $("instrumentEqEnabled")?.addEventListener("change",event=>{instrumentEqEnabled=event.target.checked;renderInstrumentEq();applyInstrumentEqChange();});
    $("instrumentEqReset")?.addEventListener("click",()=>{instrumentEqProfiles[instrumentEqSelected]=0;renderInstrumentEq();applyInstrumentEqChange();notify("รีเซ็ต Gain ของเครื่องดนตรีที่เลือกแล้ว");});
    $("instrumentEqResetAll")?.addEventListener("click",()=>{
      Object.keys(INSTRUMENT_CURVES).forEach(key=>{instrumentEqProfiles[key]=0;});
      renderInstrumentEq();applyInstrumentEqChange();
      notify("รีเซ็ต Gain เครื่องดนตรีทุกชนิดเป็น 0 dB แล้ว");
    });
    renderInstrumentEq();
  }

  function getGraphicGains() {
    return gains.map((value,i)=>Math.max(PEQ_MIN_GAIN,Math.min(PEQ_MAX_GAIN,
      (Number(value)||0)*EQ_RESPONSE_SCALE + bassProfileGainAtHz(frequencies[i])
    )));
  }
  function getPeqGains() {
    return frequencies.map(hz=>Math.max(PEQ_MIN_GAIN,Math.min(PEQ_MAX_GAIN,peqResponseAt(hz)+instrumentEqResponseAt(hz))));
  }
  function getEffectiveGains() {
    return gains.map((value,i)=>Math.max(PEQ_MIN_GAIN,Math.min(PEQ_MAX_GAIN,
      (Number(value)||0)*EQ_RESPONSE_SCALE + bassProfileGainAtHz(frequencies[i]) + peqResponseAt(frequencies[i]) + instrumentEqResponseAt(frequencies[i])
    )));
  }
  function updateBassProfileUI() {
    const select=$("bassProfileSelect"),amount=$("bassProfileAmount");
    if(select)select.value=bassProfile;
    if(amount)amount.value=String(bassProfileAmount);
    if($("bassProfileValue"))$("bassProfileValue").textContent=bassProfileNames[bassProfile]||"ปิด";
    if($("bassProfileAmountValue"))$("bassProfileAmountValue").textContent=bassProfileAmount+"%";
    if($("bassProfileDescription"))$("bassProfileDescription").textContent=
      bassProfile==="deep"?"เพิ่มย่านต่ำลึกอย่างพอดี เน้นน้ำหนักช่วง 30–90 Hz":
      bassProfile==="soft"?"เน้นเบสกลมมนช่วง 60–160 Hz ลดเสียงทุ้มลึกที่ขุ่น":
      bassProfile==="sub"?"ซับนุ่มลึก 20–120 Hz • อิ่มนุ่มที่ 48 Hz ลดแรงสั่นต่ำกว่า 24 Hz และคุมย่านบวม":
      "เลือกโหมดเพื่อปรับคาแรกเตอร์เบสแยกจาก EQ หลัก";
  }
  function setBassProfile(mode) {
    bassProfile=["deep","soft","sub"].includes(mode)?mode:"off";
    updateBassProfileUI();applyAudioSettings();syncNative();persist();renderAdjustmentStatus();
  }
  function setBassProfileAmount(value) {
    bassProfileAmount=Math.max(0,Math.min(100,Number(value)||0));
    updateBassProfileUI();applyAudioSettings();syncNative();persist();renderAdjustmentStatus();
  }

  function notify(message) { const el = $("statusToast"); if (el) el.textContent = message; }
  function dbText(v) { return (v > 0 ? "+" : "") + Number(v).toFixed(1) + " dB"; }
  // Coalesce high-frequency control input so the UI stays responsive.
  let smoothNativeTimer = 0, smoothPersistTimer = 0, peqGraphFrame = 0;
  function scheduleSmoothNativeSync() {
    if (smoothNativeTimer) return;
    smoothNativeTimer = setTimeout(() => {
      smoothNativeTimer = 0;
      syncNative();
    }, 34);
  }
  function scheduleSmoothPersist() {
    if (smoothPersistTimer) clearTimeout(smoothPersistTimer);
    smoothPersistTimer = setTimeout(() => {
      smoothPersistTimer = 0;
      persist();
    }, 220);
  }
  function flushSmoothChanges() {
    if (smoothNativeTimer) { clearTimeout(smoothNativeTimer); smoothNativeTimer = 0; syncNative(); }
    if (smoothPersistTimer) { clearTimeout(smoothPersistTimer); smoothPersistTimer = 0; persist(); }
    renderAdjustmentStatus();
  }
  function getPlugin() {
    try { return window.Capacitor?.Plugins?.No12Audio || null; } catch (_) { return null; }
  }
  let nativeSyncTimer = null, nativeSyncBusy = false, nativeSyncQueued = null;
  function syncNative() {
    const payload = {
      enabled,
      gains: getGraphicGains(),
      peqGains: getPeqGains(),
      bass: Number($("bassBoostSlider")?.value || 0) * TONE_RESPONSE_SCALE,
      mid: Number($("midBoostSlider")?.value || 0) * TONE_RESPONSE_SCALE,
      treble: Number($("trebleBoostSlider")?.value || 0) * TONE_RESPONSE_SCALE,
      preamp: Number($("preampSlider")?.value || 0),
      masterGain: Number($("masterGainSlider")?.value || 0),
      masterBoost: Number($("masterBoostSlider")?.value || 0),
      balance: Number($("balanceSlider")?.value || 0) / 100,
      subEnabled: !!subEnabled,
      subGain: Number($("subGainSlider")?.value || 0) * SUB_RESPONSE_SCALE,
      subCutoff: Number($("subCutoffSlider")?.value || 80),
      crossover: Number($("subCutoffSlider")?.value || 80) / 200,
      limiter: true,
      bandMode: String(bandCount)
    };

    // The Android build injects a native-DSP bridge that ramps parameters
    // smoothly. Always use that single path; do not send a second, immediate
    // syncGlobalDsp call that can fight the ramp and create audible zipper noise.
    if (typeof window.no12SetFullDsp === "function") {
      window.no12SetFullDsp(payload);
      return;
    }

    // Safe fallback for builds without the bridge: serialize and coalesce updates.
    const plugin = getPlugin();
    if (!plugin?.syncGlobalDsp) return;
    nativeSyncQueued = payload;
    if (nativeSyncTimer) return;
    const flush = async () => {
      nativeSyncTimer = null;
      if (nativeSyncBusy) {
        if (nativeSyncQueued && !nativeSyncTimer) nativeSyncTimer = setTimeout(flush, 50);
        return;
      }
      const latest = nativeSyncQueued;
      nativeSyncQueued = null;
      if (!latest) return;
      nativeSyncBusy = true;
      try { await plugin.syncGlobalDsp(latest); }
      catch (err) { console.warn("[No12] Native DSP unavailable", err); }
      finally {
        nativeSyncBusy = false;
        if (nativeSyncQueued && !nativeSyncTimer) nativeSyncTimer = setTimeout(flush, 50);
      }
    };
    nativeSyncTimer = setTimeout(flush, 50);
  }

  function setAppearance(mode) {
    const safeMode = mode === "light" ? "light" : "dark";
    document.body.dataset.mode = safeMode;
    document.documentElement.dataset.mode = safeMode;
    $("darkModeBtn")?.classList.toggle("active", safeMode === "dark");
    $("lightModeBtn")?.classList.toggle("active", safeMode === "light");
    try { localStorage.setItem("no12-mode", safeMode); } catch (_) {}
  }

  function setSurfaceMode(mode) {
    const safeMode = mode === "liquid" ? "liquid" : "normal";
    document.body.dataset.surface = safeMode;
    $("normalSurfaceBtn")?.classList.toggle("active", safeMode === "normal");
    $("liquidSurfaceBtn")?.classList.toggle("active", safeMode === "liquid");
    try { localStorage.setItem("no12-surface", safeMode); } catch (_) {}
  }

  function setTheme(name) {
    document.body.dataset.theme = name;
    document.querySelectorAll(".theme-btn").forEach(b => b.classList.toggle("active", b.dataset.theme === name));
    const item = themes.find(t => t[0] === name);
    $("activeThemeLabel").textContent = "ธีม: " + (item?.[1] || "Thanadon Flame");
    localStorage.setItem("no12-theme", name);

  }

  let beatLightFrame = 0, beatLightMode = "off", beatLightBass = 0, beatLightLevel = 0;
  let beatLightResponseMode = "full", beatLightSpectrumValues = [];
  let beatLightLastTime = 0, beatLightPhase = 0;
  let beatLightSpeed = 2, beatLightFlash = 35, beatLightFlashRate = 2;
  let beatLightSize = 1;
  let beatLightFlashPhase = 0;
  const beatLightPalette = ["#ff3b7a","#ffbd45","#48f5c5","#36a8ff","#a56bff"];
  const beatLightColors = ["#ff3158","#ff7a18","#ffd633","#8be04e","#12d6a0","#20d9df","#2585ff","#684bff","#bd55ff","#ff4fc3","#ffffff","#ff4b35"];
  let beatLightSelectedColor = "#ff3158";
  let beatLightAutoColorMode = "spectrum";
  function ensureBeatLightCanvas(){
    let canvas=$("beatLightCanvas");
    if(!canvas){
      canvas=document.createElement("canvas");canvas.id="beatLightCanvas";
      canvas.setAttribute("aria-hidden","true");
      document.body.insertBefore(canvas,document.body.firstChild);
    }
    return canvas;
  }
  function beatLightColor(position){
    const colors=beatLightColors;
    const phase=((position%1)+1)%1;
    if(beatLightAutoColorMode==="manual") return beatLightSelectedColor;
    if(beatLightAutoColorMode==="cycle") return colors[Math.floor((beatLightPhase*8)%colors.length)];
    if(beatLightAutoColorMode==="random"){
      const step=Math.floor(beatLightPhase*18);
      const index=Math.abs(Math.floor(Math.sin(step*12.9898)*43758.5453))%colors.length;
      return colors[index];
    }
    if(beatLightAutoColorMode==="duo"){
      const pair=[colors[0],colors[5]];
      return pair[Math.floor(beatLightPhase*12)%2];
    }
    if(beatLightAutoColorMode==="spectrum"||beatLightMode==="flow"){
      const scaled=(phase+beatLightPhase*.55)%1*(colors.length-1);
      const index=Math.floor(scaled),mix=scaled-index;
      const a=colors[index],b=colors[Math.min(index+1,colors.length-1)];
      const parse=c=>[parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16)];
      const x=parse(a),y=parse(b);
      return "rgb("+x.map((v,i)=>Math.round(v+(y[i]-v)*mix)).join(",")+")";
    }
    return beatLightSelectedColor;
  }
  function beatLightPerimeterPoint(t,x,y,w,h,r){
    const straightW=Math.max(0,w-2*r),straightH=Math.max(0,h-2*r),arc=Math.PI*r/2;
    const total=2*(straightW+straightH)+4*arc;let d=((t%1)+1)%1*total;
    if(d<straightW)return{x:x+r+d,y};
    d-=straightW;if(d<arc){const a=-Math.PI/2+d/r;return{x:x+w-r+Math.cos(a)*r,y:y+r+Math.sin(a)*r};}
    d-=arc;if(d<straightH)return{x:x+w,y:y+r+d};
    d-=straightH;if(d<arc){const a=d/r;return{x:x+w-r+Math.cos(a)*r,y:y+h-r+Math.sin(a)*r};}
    d-=arc;if(d<straightW)return{x:x+w-r-d,y:y+h};
    d-=straightW;if(d<arc){const a=Math.PI/2+d/r;return{x:x+r+Math.cos(a)*r,y:y+h-r+Math.sin(a)*r};}
    d-=arc;if(d<straightH)return{x,y:y+h-r-d};
    d-=straightH;const a=Math.PI+d/r;return{x:x+r+Math.cos(a)*r,y:y+r+Math.sin(a)*r};
  }
  // CanvasRenderingContext2D.roundRect is missing in some Android WebView builds.
  // Draw the same rounded path with quadratic curves for broad WebView compatibility.
  function beatLightRoundRectPath(ctx,x,y,w,h,r){
    const radius=Math.max(0,Math.min(r,w/2,h/2));
    ctx.beginPath();
    ctx.moveTo(x+radius,y);
    ctx.lineTo(x+w-radius,y);
    ctx.quadraticCurveTo(x+w,y,x+w,y+radius);
    ctx.lineTo(x+w,y+h-radius);
    ctx.quadraticCurveTo(x+w,y+h,x+w-radius,y+h);
    ctx.lineTo(x+radius,y+h);
    ctx.quadraticCurveTo(x,y+h,x,y+h-radius);
    ctx.lineTo(x,y+radius);
    ctx.quadraticCurveTo(x,y,x+radius,y);
    ctx.closePath();
  }
  function drawBeatLight(timestamp){
    beatLightFrame=0;
    if(beatLightMode==="off"||document.hidden)return;
    if(timestamp-beatLightLastTime<30){beatLightFrame=requestAnimationFrame(drawBeatLight);return;}
    const canvas=ensureBeatLightCanvas(),rect=canvas.getBoundingClientRect();
    if(rect.width<2||rect.height<2){beatLightFrame=requestAnimationFrame(drawBeatLight);return;}
    const dpr=Math.min(2,window.devicePixelRatio||1),w=rect.width,h=rect.height;
    const cw=Math.round(w*dpr),ch=Math.round(h*dpr);
    if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;}
    const ctx=canvas.getContext("2d");ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
    const dt=beatLightLastTime?Math.min(50,timestamp-beatLightLastTime):30;beatLightLastTime=timestamp;
    // Advance the animation only while captured audio is present. When playback
    // stops, the lights settle instead of continuing to run on a timer.
    beatLightBass+=(beatLightLevel-beatLightBass)*(beatLightLevel > beatLightBass ? 0.42 : 0.16);
    const audioActive=beatLightBass>.018;
    if(audioActive){
      beatLightPhase=(beatLightPhase+dt*.00016*beatLightSpeed)%1;
      beatLightFlashPhase=(beatLightFlashPhase+dt*beatLightFlashRate*.006283)%6.283185;
    }
    const flashMix=beatLightFlash/100;
    const strobe=1-flashMix*.72+flashMix*.28*(.5+.5*Math.sin(beatLightFlashPhase));
    const beatPop=1+beatLightBass*flashMix*.7;
    const x=7,y=7,pw=Math.max(10,w-14),ph=Math.max(10,h-14),r=Math.min(24,pw/2,ph/2);
    const pulse=.16+beatLightBass*.84;
    const sizeScale=beatLightSize;
    const drawRoundRect=()=>beatLightRoundRectPath(ctx,x,y,pw,ph,r);
    ctx.lineCap="round";ctx.lineJoin="round";
    if(beatLightMode==="pulse"){
      drawRoundRect();ctx.strokeStyle=beatLightColor(beatLightPhase);ctx.lineWidth=(3+beatLightBass*7)*sizeScale;
      ctx.shadowColor=beatLightColor(beatLightPhase);ctx.shadowBlur=(12+beatLightBass*34)*sizeScale;ctx.globalAlpha=Math.min(1,pulse*strobe*beatPop);ctx.stroke();
      ctx.globalAlpha=1;ctx.shadowBlur=0;
    }else if(beatLightMode==="strobe"){
      const flashOn=Math.sin(beatLightFlashPhase)>Math.max(-.95,.55-flashMix*.9);
      drawRoundRect();ctx.strokeStyle=beatLightColor(beatLightPhase);ctx.lineWidth=(4+beatLightBass*5)*sizeScale;
      ctx.shadowColor=beatLightColor(beatLightPhase);ctx.shadowBlur=(18+beatLightBass*28)*sizeScale;
      ctx.globalAlpha=flashOn?Math.min(1,.25+flashMix*.75+beatLightBass*.25):.035;ctx.stroke();
      ctx.globalAlpha=1;ctx.shadowBlur=0;
    }else if(beatLightMode==="chase"){
      drawRoundRect();ctx.strokeStyle=beatLightColor(beatLightPhase);ctx.lineWidth=(4+beatLightBass*3)*sizeScale;
      ctx.shadowColor=beatLightColor(.5);ctx.shadowBlur=20*sizeScale;ctx.globalAlpha=Math.min(1,.55+beatLightBass*.45);
      ctx.setLineDash([Math.max(18,w*.075),Math.max(18,w*.055)]);ctx.lineDashOffset=-beatLightPhase*(w+h)*10;ctx.stroke();
      ctx.setLineDash([]);ctx.globalAlpha=1;ctx.shadowBlur=0;
    }else if(beatLightMode==="sparkle"){
      const count=70,bins=Array.isArray(beatLightSpectrumValues)?beatLightSpectrumValues:[];
      for(let i=0;i<count;i++){
        const t=(i/count+beatLightPhase*.22)%1,pt=beatLightPerimeterPoint(t,x,y,pw,ph,r);
        const v=bins.length?Math.max(0,Math.min(1,(Number(bins[i%bins.length])||0)/100)):0;
        const twinkle=.25+.75*Math.abs(Math.sin(beatLightFlashPhase+i*2.399));
        const size=(1.2+twinkle*(1+v*3))*sizeScale;
        ctx.beginPath();ctx.arc(pt.x,pt.y,size,0,Math.PI*2);ctx.fillStyle=beatLightColor(t);
        ctx.shadowColor=beatLightColor(t);ctx.shadowBlur=(6+twinkle*15)*sizeScale;ctx.globalAlpha=Math.min(1,twinkle*(.35+v*.65));ctx.fill();
      }
      ctx.globalAlpha=1;ctx.shadowBlur=0;
    }else if(beatLightMode==="equalizer"){
      const count=Math.max(36,Math.min(100,Math.round((w+h)/12))),bins=Array.isArray(beatLightSpectrumValues)?beatLightSpectrumValues:[];
      for(let i=0;i<count;i++){
        const v=bins.length?Math.max(0,Math.min(1,(Number(bins[Math.floor(i/count*bins.length)])||0)/100)):0;
        const lit=Math.max(.07,v*1.35)*(.4+beatLightBass*.8),t=i/count,pt=beatLightPerimeterPoint(t,x,y,pw,ph,r);
        ctx.beginPath();ctx.arc(pt.x,pt.y,(1.2+lit*2.5)*sizeScale,0,Math.PI*2);
        ctx.fillStyle=beatLightColor(t+beatLightPhase*.7);ctx.globalAlpha=Math.min(1,(.2+lit*.9)*strobe);ctx.shadowColor=beatLightColor(t);ctx.shadowBlur=(5+lit*12)*sizeScale;ctx.fill();
      }
      ctx.globalAlpha=1;ctx.shadowBlur=0;
    }else{
      const gradient=ctx.createLinearGradient(0,0,w,h);
      if(beatLightMode==="flow") beatLightPalette.forEach((color,i)=>gradient.addColorStop(i/(beatLightPalette.length-1),color));
      else { gradient.addColorStop(0,beatLightColor(0));gradient.addColorStop(1,beatLightColor(.72)); }
      drawRoundRect();ctx.strokeStyle=gradient;ctx.lineWidth=(beatLightMode==="comet"?3.5:3)*sizeScale;
      ctx.shadowColor=beatLightColor(.5);
      ctx.shadowBlur=(beatLightMode==="comet"?22:12+beatLightBass*22)*sizeScale;
      ctx.globalAlpha=Math.min(1,(.3+beatLightBass*.65)*strobe*beatPop);ctx.setLineDash(beatLightMode==="comet"?[Math.max(30,w*.16),Math.max(90,(w+h)*.85)]:[Math.max(48,w*.22),Math.max(12,w*.045)]);
      ctx.lineDashOffset=-beatLightPhase*(w+h)*7;ctx.stroke();
      ctx.setLineDash([]);ctx.globalAlpha=1;ctx.shadowBlur=0;
    }
    beatLightFrame=requestAnimationFrame(drawBeatLight);
  }
  function updateBeatLightSignal(values,hasSignal,inputRms=0){
    const bins=Array.isArray(values)?values:[];
    if(!bins.length){
      beatLightLevel=0;beatLightSpectrumValues=[];return;
    }
    // The native analyzer exposes 24 logarithmic bands spanning 20 Hz–20 kHz.
    // 20–160 Hz therefore occupies approximately the first 8 bands.
    const bassBandCount=Math.max(1,Math.min(bins.length,Math.ceil(bins.length*Math.log(160/20)/Math.log(20000/20))));
    const selected=beatLightResponseMode==="bass"
      ? bins.slice(0,bassBandCount)
      : bins.slice();
    beatLightSpectrumValues=beatLightResponseMode==="bass"
      ? bins.map((value,index)=>index<bassBandCount?value:0)
      : bins.slice();
    if(!hasSignal){
      beatLightLevel=0;return;
    }
    let sum=0,peak=0;
    for(const raw of selected){
      const value=Math.max(0,Math.min(100,Number(raw)||0));
      sum+=value;peak=Math.max(peak,value);
    }
    const average=selected.length?sum/selected.length:0;
    // Use only the selected spectrum bands. Global RMS is deliberately excluded:
    // it would let vocals/high frequencies trigger the bass-only mode.
    const level=Math.max(average,peak*.28);
    beatLightLevel=Math.max(0,Math.min(1,(level-0.8)/42));
  }
  document.addEventListener("visibilitychange",()=>{
    if(!document.hidden&&beatLightMode!=="off"&&!beatLightFrame)beatLightFrame=requestAnimationFrame(drawBeatLight);
  });
  function setupBeatLightControls(){
    const autoPicker=$("beatLightAutoColorPicker");
    if(autoPicker){
      const allowed=["spectrum","cycle","random","duo","manual"];
      const savedMode=(()=>{try{return localStorage.getItem("no12-beatLightAutoColorMode");}catch(_){return null;}})();
      if(allowed.includes(savedMode))beatLightAutoColorMode=savedMode;
      const paintAuto=()=>autoPicker.querySelectorAll("[data-auto-color]").forEach(button=>{
        const active=button.dataset.autoColor===beatLightAutoColorMode;
        button.classList.toggle("active",active);
        button.style.borderColor=active?"var(--accent-primary)":"";
        button.style.boxShadow=active?"0 0 0 1px var(--accent-primary),0 0 14px var(--glow-1)":"";
      });
      autoPicker.addEventListener("click",event=>{
        const button=event.target.closest("[data-auto-color]");if(!button)return;
        if(!allowed.includes(button.dataset.autoColor))return;
        beatLightAutoColorMode=button.dataset.autoColor;
        try{localStorage.setItem("no12-beatLightAutoColorMode",beatLightAutoColorMode);}catch(_){}
        paintAuto();
      });
      paintAuto();
    }
    const picker=$("beatLightColorPicker");
    if(picker){
      let savedColor=null;try{savedColor=localStorage.getItem("no12-beatLightColor");}catch(_){}
      if(beatLightColors.includes(savedColor))beatLightSelectedColor=savedColor;
      const paint=()=>picker.querySelectorAll("[data-beat-color]").forEach(button=>{
        const active=button.dataset.beatColor===beatLightSelectedColor;
        button.style.borderColor=active?"#ffffff":"rgba(255,255,255,.22)";
        button.style.boxShadow=active?"0 0 0 2px "+beatLightSelectedColor+",0 0 18px "+beatLightSelectedColor+"aa":"0 0 13px "+button.dataset.beatColor+"55";
      });
      picker.addEventListener("click",event=>{
        const button=event.target.closest("[data-beat-color]");if(!button)return;
        beatLightSelectedColor=button.dataset.beatColor;
        beatLightAutoColorMode="manual";
        try{localStorage.setItem("no12-beatLightColor",beatLightSelectedColor);localStorage.setItem("no12-beatLightAutoColorMode","manual");}catch(_){}
        paint();
        autoPicker?.querySelectorAll("[data-auto-color]").forEach(item=>item.classList.remove("active"));
      });
      paint();
    }
    document.querySelectorAll("[data-beat-response]").forEach(button=>{
      button.addEventListener("click",()=>{
        beatLightResponseMode=button.dataset.beatResponse==="bass"?"bass":"full";
        document.querySelectorAll("[data-beat-response]").forEach(item=>{
          const active=item===button;
          item.classList.toggle("accent",active);
          item.setAttribute("aria-pressed",active?"true":"false");
        });
        try{localStorage.setItem("no12-beatLightResponseMode",beatLightResponseMode);}catch(_){}
        updateBeatLightSignal(spectrumLatestValues,spectrumLatestSignal);
        const status=$("beatLightStatus");
        if(status)status.textContent=beatLightResponseMode==="bass"
          ?"โหมดเฉพาะเบส • ไฟตอบสนองเฉพาะ 20–160 Hz"
          :"โหมดทุกย่าน • ไฟตอบสนองตามเบส เสียงกลาง และเสียงแหลม";
      });
    });
    try{
      const savedResponse=localStorage.getItem("no12-beatLightResponseMode");
      if(savedResponse==="bass")beatLightResponseMode="bass";
    }catch(_){}
    document.querySelectorAll("[data-beat-response]").forEach(item=>{
      const active=item.dataset.beatResponse===beatLightResponseMode;
      item.classList.toggle("accent",active);
      item.setAttribute("aria-pressed",active?"true":"false");
    });
    $("beatLightCaptureBtn")?.addEventListener("click",startPlaybackCapture);
    $("beatLightStopCaptureBtn")?.addEventListener("click",stopPlaybackCapture);
    const controls=[
      ["beatLightSize","beatLightSizeValue",v=>Math.round(v)+"%",v=>beatLightSize=v/100],
      ["beatLightSpeed","beatLightSpeedValue",v=>v.toFixed(1)+"x",v=>beatLightSpeed=v],
      ["beatLightFlash","beatLightFlashValue",v=>Math.round(v)+"%",v=>beatLightFlash=v],
      ["beatLightFlashRate","beatLightFlashRateValue",v=>Number(v).toFixed(1)+" Hz",v=>beatLightFlashRate=v]
    ];
    controls.forEach(([id,out,format,apply])=>{
      const input=$(id),label=$(out);if(!input||!label)return;
      const key="no12-"+id;
      let saved=null;try{saved=localStorage.getItem(key);}catch(_){}
      if(saved!==null&&Number.isFinite(Number(saved)))input.value=String(Math.max(Number(input.min),Math.min(Number(input.max),Number(saved))));
      const update=()=>{
        const value=Number(input.value);apply(value);label.textContent=format(value);
        try{localStorage.setItem(key,String(value));}catch(_){}
      };
      input.addEventListener("input",update);update();
    });
  }
  function setSpecialMode(mode) {
    const allowed = ["flow","pulse","equalizer","comet","strobe","chase","sparkle"];
    const selected = allowed.includes(mode) ? mode : "off";
    beatLightMode=selected;
    if (selected === "off") {
      delete document.body.dataset.special;
      if(beatLightFrame)cancelAnimationFrame(beatLightFrame);
      beatLightFrame=0;beatLightLastTime=0;
      const canvas=$("beatLightCanvas");if(canvas){const ctx=canvas.getContext("2d");ctx?.clearRect(0,0,canvas.width,canvas.height);}
    } else {
      document.body.dataset.special=selected;
      ensureBeatLightCanvas();
      if(!beatLightFrame)beatLightFrame=requestAnimationFrame(drawBeatLight);
    }
    document.querySelectorAll("[data-special-mode]").forEach(button => {
      button.classList.toggle("active", button.dataset.specialMode === selected);
    });
    const status=$("beatLightStatus");
    if(status)status.textContent=selected==="off"?"ปิดไฟวิ่งแล้ว":capturePolling?"ไฟกำลังตอบสนองตามจังหวะเพลง":"เปิดจับเสียงภายในเพื่อให้ไฟวิ่งตามจังหวะเพลง";
    try { localStorage.setItem("no12-special-mode", selected); } catch (_) {}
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
    const savedTheme = localStorage.getItem("no12-theme") || "flame";
    setTheme(themes.some(t => t[0] === savedTheme) ? savedTheme : "flame");
    setAppearance(localStorage.getItem("no12-mode") || "dark");
  }


  function renderPeqBandButtons(){
    const host=$("peqBandButtons");if(!host)return;
    host.innerHTML="";
    peqBands.slice(0,peqBandCount).forEach((band,i)=>{
      const b=document.createElement("button");b.type="button";b.className="peq-band-btn"+(i===peqSelectedBand?" active":"")+(band.enabled?"":" is-off");
      b.textContent=String(i+1);b.setAttribute("aria-label","เลือก PEQ band "+(i+1));
      b.addEventListener("click",()=>{peqSelectedBand=i;updateParametricEqUI();});
      host.appendChild(b);
    });
    const count=$("peqBandCount");if(count)count.value=String(peqBandCount);
  }
  function initParametricEq(){
    const host=$("peqBandButtons");if(!host)return;
    renderPeqBandButtons();
    $("peqBandCount")?.addEventListener("change",ev=>{
      peqBandCount=Math.max(1,Math.min(10,Math.round(Number(ev.target.value)||10)));
      if(peqSelectedBand>=peqBandCount)peqSelectedBand=peqBandCount-1;
      renderPeqBandButtons();updateParametricEqUI();
      applyAudioSettings();flushSmoothChanges();
    });
    const freq=$("peqFreq"),q=$("peqQ"),gain=$("peqGain"),type=$("peqType"),toggle=$("peqEnabled");
    if(!freq||!q||!gain||!type||!toggle)return;
    const update=(key,value)=>{
      const b=peqBands[peqSelectedBand];
      if(key==="freq")b.freq=Math.max(20,Math.min(20000,Number(value)||20));
      if(key==="q")b.q=Math.max(PEQ_MIN_Q,Math.min(PEQ_MAX_Q,Number(value)||1));
      if(key==="gain")b.gain=Math.max(PEQ_MIN_GAIN,Math.min(PEQ_MAX_GAIN,Number(value)||0));
      if(key==="type")b.type=value;
      if(key==="enabled")b.enabled=!!value;
      updateParametricEqUI();applyAudioSettings();scheduleSmoothNativeSync();scheduleSmoothPersist();
    };
    freq.addEventListener("input",()=>update("freq",peqSliderToFrequency(freq.value)));
    q.addEventListener("input",()=>update("q",q.value));
    gain.addEventListener("input",()=>update("gain",gain.value));
    type.addEventListener("change",()=>update("type",type.value));
    toggle.addEventListener("change",()=>update("enabled",toggle.checked));
    $("peqReset")?.addEventListener("click",()=>{
      peqBands[peqSelectedBand]={...peqBands[peqSelectedBand],gain:0,q:1,type:"Bell"};
      updateParametricEqUI();applyAudioSettings();flushSmoothChanges();
    });
    const canvas=$("peqGraph");
    if(canvas){
      const point=(ev)=>{
        const rect=canvas.getBoundingClientRect(),x=(ev.clientX-rect.left-42)/Math.max(1,rect.width-54),y=(ev.clientY-rect.top-12)/Math.max(1,rect.height-42);
        const freq=20*Math.pow(1000,Math.max(0,Math.min(1,x)));
        const db=PEQ_MAX_GAIN-(Math.max(0,Math.min(1,y))*(PEQ_MAX_GAIN-PEQ_MIN_GAIN));
        const b=peqBands[peqSelectedBand];b.freq=Math.max(20,Math.min(20000,freq));b.gain=Math.max(-18,Math.min(18,db));
        updateParametricEqUI(false);applyAudioSettings();scheduleSmoothNativeSync();scheduleSmoothPersist();
      };
      canvas.addEventListener("pointerdown",ev=>{peqDragPointer=ev.pointerId;canvas.setPointerCapture(ev.pointerId);point(ev);});
      canvas.addEventListener("pointermove",ev=>{if(peqDragPointer===ev.pointerId)point(ev);});
      const end=ev=>{if(peqDragPointer===ev.pointerId){peqDragPointer=null;flushSmoothChanges();}};
      canvas.addEventListener("pointerup",end);canvas.addEventListener("pointercancel",end);
    }
    updateParametricEqUI();
  }
  function updateParametricEqUI(refreshButtons=true){
    const b=peqBands[peqSelectedBand];if(!b)return;
    const set=(id,value)=>{const el=$(id);if(el)el.value=String(value);};
    set("peqFreq",peqFrequencyToSlider(b.freq));set("peqQ",b.q);set("peqGain",b.gain);set("peqType",b.type);
    if($("peqEnabled"))$("peqEnabled").checked=!!b.enabled;
    if($("peqFreqValue"))$("peqFreqValue").textContent=(b.freq>=1000?(b.freq/1000).toFixed(b.freq%1000?2:0)+" kHz":b.freq.toFixed(1)+" Hz");
    if($("peqQValue"))$("peqQValue").textContent=b.q.toFixed(2);
    if($("peqGainValue"))$("peqGainValue").textContent=(b.gain>0?"+":"")+b.gain.toFixed(1)+" dB";
    if($("peqBandCountValue"))$("peqBandCountValue").textContent=peqBandCount+" / 10";
    if($("peqActiveLabel"))$("peqActiveLabel").textContent=b.enabled?"เปิดใช้งาน":"ปิดใช้งาน";
    if(refreshButtons){
      document.querySelectorAll(".peq-band-btn").forEach((el,i)=>el.classList.toggle("active",i===peqSelectedBand));
      document.querySelectorAll(".peq-band-btn").forEach((el,i)=>el.classList.toggle("is-off",!peqBands[i].enabled));
      const count=$("peqBandCount");if(count)count.value=String(peqBandCount);
    }
    if(!peqGraphFrame)peqGraphFrame=requestAnimationFrame(()=>{peqGraphFrame=0;drawParametricEqGraph();});
  }
  function drawParametricEqGraph(){
    const canvas=$("peqGraph");if(!canvas)return;
    const rect=canvas.getBoundingClientRect(),dpr=Math.min(2,window.devicePixelRatio||1);
    const w=Math.max(360,Math.round(rect.width*dpr)),h=Math.max(190,Math.round(rect.height*dpr));
    if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
    const c=canvas.getContext("2d");if(!c)return;
    const l=42,r=12,t=12,b=30,pw=w-l-r,ph=h-t-b;
    c.clearRect(0,0,w,h);c.fillStyle="#090e16";c.fillRect(0,0,w,h);
    const x=hz=>l+(Math.log10(hz/20)/3)*pw,y=db=>t+((PEQ_MAX_GAIN-db)/(PEQ_MAX_GAIN-PEQ_MIN_GAIN))*ph;
    for(let db=PEQ_MIN_GAIN;db<=PEQ_MAX_GAIN;db+=5){c.strokeStyle=db===0?"rgba(220,235,245,.55)":"rgba(140,160,180,.18)";c.beginPath();c.moveTo(l,y(db));c.lineTo(w-r,y(db));c.stroke();c.fillStyle="#aab8c8";c.font=(10*dpr)+"px sans-serif";c.fillText((db>0?"+":"")+db,l-34,y(db)+3*dpr);}
    [20,50,100,200,500,1000,2000,5000,10000,20000].forEach(hz=>{const xx=x(hz);c.strokeStyle="rgba(140,160,180,.16)";c.beginPath();c.moveTo(xx,t);c.lineTo(xx,h-b);c.stroke();c.fillStyle="#aab8c8";c.font=(9*dpr)+"px sans-serif";c.textAlign="center";c.fillText(hz>=1000?(hz/1000)+"k":String(hz),xx,h-9*dpr);});
    const activeBands=peqBands.slice(0,peqBandCount);
    const response=hz=>activeBands.reduce((sum,band)=>sum+peqBandResponse(band,hz),0);
    activeBands.forEach((band,i)=>{
      if(!band.enabled)return;
      c.beginPath();c.strokeStyle=i===peqSelectedBand?"rgba(255,204,100,.85)":"rgba(70,220,190,.38)";c.lineWidth=(i===peqSelectedBand?2.1:1.3)*dpr;
      for(let n=0;n<=300;n++){const hz=20*Math.pow(1000,n/300),xx=x(hz),yy=y(peqBandResponse(band,hz));if(n===0)c.moveTo(xx,yy);else c.lineTo(xx,yy);}c.stroke();
      const xx=x(band.freq),yy=y(band.gain);c.beginPath();c.arc(xx,yy,(i===peqSelectedBand?8:6)*dpr,0,Math.PI*2);c.fillStyle=i===peqSelectedBand?"#f6c66b":"#39d6b4";c.fill();c.strokeStyle="#071018";c.lineWidth=2*dpr;c.stroke();
      c.fillStyle="#f8fafc";c.font="bold "+(10*dpr)+"px sans-serif";c.textAlign="center";c.fillText(String(i+1),xx,yy+3*dpr);
    });
    c.beginPath();c.strokeStyle="#45d7ba";c.lineWidth=2.4*dpr;
    for(let n=0;n<=500;n++){const hz=20*Math.pow(1000,n/500),xx=x(hz),yy=y(Math.max(PEQ_MIN_GAIN,Math.min(PEQ_MAX_GAIN,response(hz))));if(n===0)c.moveTo(xx,yy);else c.lineTo(xx,yy);}c.stroke();
  }

  function renderBands() {
    const host = $("bandsContainer");
    if (!host) return;
    const visualizerCard = $("musicVisualizerCard");
    // renderBands() can run repeatedly (FULL/NORMAL, presets, band-count changes).
    // Reuse controls already docked in the EQ before clearing the previous console.
    const existingCaptureDock = host.querySelector(".eq-console-capture");
    const captureStatus = existingCaptureDock?.querySelector(".music-status")
      || $("musicStatusText")?.closest(".music-status");
    const captureTools = existingCaptureDock?.querySelector(".spectrum-tools")
      || visualizerCard?.querySelector(".spectrum-tools");
    const captureActions = existingCaptureDock?.querySelector(".action-row")
      || visualizerCard?.querySelector(".action-row");
    captureTools?.querySelector("#spectrumVisibilityBtn")?.remove();
    host.innerHTML = "";
    const list = modes[bandCount];
    const consoleRoot = document.createElement("div");
    consoleRoot.className = "eq-console";
    consoleRoot.classList.toggle("is-full", fullEqMode);
    const toolbar = document.createElement("div");
    toolbar.className = "eq-console-toolbar";
    const title = document.createElement("div");
    title.className = "eq-console-title";
    title.innerHTML = '<span class="eq-console-live"></span><span>GRAPHIC EQ • '+bandCount+' BAND L/R</span>';
    const linked = document.createElement("span");
    linked.className = "eq-console-link";
    linked.textContent = "● LINK L/R";
    linked.title = "แชนเนลซ้ายและขวาใช้ค่า EQ ชุดเดียวกัน";
    const viewToggle = document.createElement("button");
    viewToggle.type = "button";
    viewToggle.className = "eq-console-mode-toggle";
    viewToggle.textContent = fullEqMode ? "NORMAL" : "FULL EQ";
    viewToggle.setAttribute("aria-pressed", String(fullEqMode));
    viewToggle.title = "สลับโหมดแสดง EQ ทุกย่านพร้อมกัน";
    viewToggle.addEventListener("click", () => {
      fullEqMode = !fullEqMode;
      persist();
      renderBands();
    });
    const peaksToggle=document.createElement("button");
    peaksToggle.type="button";
    peaksToggle.className="eq-console-mode-toggle";
    peaksToggle.textContent="PEAKS: "+(spectrumPeaksVisible?"ON":"OFF");
    peaksToggle.setAttribute("aria-pressed",String(spectrumPeaksVisible));
    peaksToggle.title="เปิดหรือซ่อนตัวเลขความถี่ PEAKS ที่เปลี่ยนตามเสียงแบบเรียลไทม์";
    peaksToggle.addEventListener("click",()=>{
      spectrumPeaksVisible=!spectrumPeaksVisible;
      try{localStorage.setItem("thanadon-spectrum-peaks-visible",spectrumPeaksVisible?"1":"0");}catch(_){}
      peaksToggle.textContent="PEAKS: "+(spectrumPeaksVisible?"ON":"OFF");
      peaksToggle.setAttribute("aria-pressed",String(spectrumPeaksVisible));
      updateEqModeStatus(spectrumLatestSignal);
    });
    const responseToggle=document.createElement("button");
    responseToggle.type="button";
    responseToggle.className="eq-console-mode-toggle";
    responseToggle.textContent=spectrumResponseMode==="frequency"?"FREQUENCY":"NORMAL";
    responseToggle.setAttribute("aria-pressed",String(spectrumResponseMode==="frequency"));
    responseToggle.title="สลับการตอบสนองของมิเตอร์ระหว่างแบบปกติกับแยกตามความถี่ FFT";
    responseToggle.addEventListener("click",()=>{
      spectrumResponseMode=spectrumResponseMode==="frequency"?"normal":"frequency";
      try{localStorage.setItem("thanadon-spectrum-response-mode",spectrumResponseMode);}catch(_){}
      responseToggle.textContent=spectrumResponseMode==="frequency"?"FREQUENCY":"NORMAL";
      responseToggle.setAttribute("aria-pressed",String(spectrumResponseMode==="frequency"));
      responseToggle.title=spectrumResponseMode==="frequency"
        ?"FREQUENCY: แยกข้อมูล FFT ตามความถี่กลางของ EQ ทั้ง 31 แบนด์"
        :"NORMAL: แสดงมิเตอร์แบบเดิมที่เกลี่ยพลังงานจาก FFT band ข้างเคียง";
      updateEqSpectrumMeters(spectrumLatestValues,spectrumLatestSignal);
      updateEqModeStatus(spectrumLatestSignal);
    });
    toolbar.append(title, linked, responseToggle, viewToggle, peaksToggle);
    const modeStatus=document.createElement("div");
    modeStatus.className="eq-console-status";
    modeStatus.id="eqModeStatus";
    modeStatus.innerHTML='<span data-status-response></span><span data-status-range></span><span data-status-view></span><span data-status-signal></span><span data-status-peaks></span>';
    const scroll = document.createElement("div");
    scroll.className = "eq-console-scroll";
    const makeRow = (channel) => {
      const row = document.createElement("div");
      row.className = "eq-console-row";
      row.style.setProperty("--eq-band-count", String(list.length));
      const badge = document.createElement("div");
      badge.className = "eq-console-channel eq-console-channel-"+channel.toLowerCase();
      badge.innerHTML = '<strong>'+channel+'</strong><span>'+ (channel==="L"?"LEFT":"RIGHT") +'</span><small>31 BAND<br>dB</small>';
      row.appendChild(badge);
      const bank = document.createElement("div");
      bank.className = "eq-console-bank";
      bank.style.setProperty("--eq-band-count", String(list.length));
      list.forEach(freq => {
        let index = frequencies.indexOf(freq);
        const value = index >= 0 ? gains[index] : interpolateGain(freq);
        if (index < 0) {
          index = frequencies.reduce((best,f,i) => Math.abs(Math.log(f/freq)) < Math.abs(Math.log(frequencies[best]/freq)) ? i : best,0);
        }
        const cell = document.createElement("div");
        cell.className = "eq-console-band";
        cell.dataset.eqFrequency = String(freq);
        const val = document.createElement("div");
        val.className = "eq-console-value";
        val.textContent = dbText(value);
        const track = document.createElement("div");
        track.className = "eq-console-track";
        const meter = document.createElement("span");
        meter.className = "eq-console-spectrum-meter";
        meter.setAttribute("aria-hidden","true");
        // One continuous gradient meter per EQ band; no stacked LED blocks.
        const zero = document.createElement("span");
        zero.className = "eq-console-zero";
        const slider = document.createElement("input");
        slider.type = "range";
        slider.className = "v-slider eq-console-slider";
        slider.min = "-12";
        slider.max = "12";
        slider.step = "0.5";
        slider.value = String(value);
        slider.dataset.eqIndex = String(index);
        slider.setAttribute("aria-label", channel+" channel "+freq+" Hz EQ");
        slider.addEventListener("input", () => {
          const v = Number(slider.value);
          gains[index] = v;
          document.querySelectorAll('.eq-console-slider[data-eq-index="'+index+'"]').forEach(peer => {
            peer.value = String(v);
            const peerValue = peer.closest(".eq-console-band")?.querySelector(".eq-console-value");
            if (peerValue) peerValue.textContent = dbText(v);
          });
          activePreset = "กำหนดเอง";
          const presetLabel = $("activePresetLabel");
          if (presetLabel) presetLabel.textContent = "พรีเซ็ตปัจจุบัน: กำหนดเอง";
          scheduleEqAudioApply();
          scheduleSmoothNativeSync();
          scheduleSmoothPersist();
        });
        slider.addEventListener("change", flushSmoothChanges);
        const tube = document.createElement("span");
        tube.className = "eq-console-spectrum-tube";
        tube.setAttribute("aria-hidden","true");
        // Permanent rounded glass housing; the live meter remains a separate inner layer.
        track.append(tube,meter,zero,slider);
        const label = document.createElement("div");
        label.className = "eq-console-freq";
        label.textContent = freq >= 1000 ? (freq/1000).toFixed(freq%1000 ? 1 : 0)+"k" : String(freq);
        cell.append(val,track,label);
        bank.appendChild(cell);
      });
      row.appendChild(bank);
      return row;
    };
    scroll.append(makeRow("L"),makeRow("R"));
    const captureDock = document.createElement("div");
    captureDock.className = "eq-console-capture";
    if (captureStatus) captureDock.appendChild(captureStatus);
    if (captureTools) captureDock.appendChild(captureTools);
    if (captureActions) captureDock.appendChild(captureActions);
    if (visualizerCard) visualizerCard.remove();
    consoleRoot.append(toolbar,modeStatus,captureDock,scroll);
    host.appendChild(consoleRoot);
    updateEqModeStatus(spectrumLatestSignal);
    updateEqSpectrumMeters(spectrumLatestValues,spectrumLatestSignal);
    renderAdjustmentStatus();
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
      ["โหมดเบส",bassProfileNames[bassProfile]||"ปิด"],
      ["ความเข้มเบส",bassProfileAmount+"%"],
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
  const spectrumBandCenters = Array.from({length:24},(_,i)=>20*Math.pow(20000/20,(i+0.5)/24));
  function renderPresets() {
    const host=$("presetGrid");host.innerHTML="";
    Object.keys(presets).forEach(name=>{
      const b=document.createElement("button");b.type="button";b.className="preset-chip"+(name===activePreset?" active":"");b.textContent=name;
      b.addEventListener("click",()=>applyPreset(name));host.appendChild(b);
    });
  }
  function applyPreset(name) {
    if(!presets[name])return;
    // Preset values are already defined in dB. Do not multiply them;
    // preserve the published curve and the same gain scale used by manual sliders.
    gains=presets[name].map(v=>Math.max(-12,Math.min(12,Number(v)||0)));
    activePreset=name;
    $("activePresetLabel").textContent="พรีเซ็ตปัจจุบัน: "+name;
    renderBands();
    renderPresets();
    // Apply immediately to the active in-app Web Audio graph as well as Android DSP.
    applyAudioSettings();
    syncNative();
    persist();
    renderAdjustmentStatus();
    notify("ใช้พรีเซ็ต "+name+" แล้ว");
  }
  function setMode(n) {
    bandCount=Number(n);
    document.querySelectorAll("[data-bands]").forEach(b=>b.classList.toggle("active",Number(b.dataset.bands)===bandCount));
    renderBands();persist();
  }
  function persist() {
    try { localStorage.setItem("no12-eq-state",JSON.stringify({gains,bandCount,activePreset,enabled,fullEqMode,customPreset:presets["กำหนดเอง"]||null,peqBands,peqBandCount,instrumentEqEnabled,instrumentEqSelected,instrumentEqProfiles,
      bass:$("bassBoostSlider")?.value,bassProfile,bassProfileAmount,mid:$("midBoostSlider")?.value,treble:$("trebleBoostSlider")?.value,
      preamp:$("preampSlider")?.value,master:$("masterGainSlider")?.value,boost:$("masterBoostSlider")?.value,
      balance:$("balanceSlider")?.value,device:$("deviceVolSlider")?.value,sub:subEnabled,cutoff:$("subCutoffSlider")?.value,subGain:$("subGainSlider")?.value})); } catch (_) {}
  }
  function restore() {
    try {
      const s=JSON.parse(localStorage.getItem("no12-eq-state")||"null");if(!s)return;
      if(Array.isArray(s.customPreset)&&s.customPreset.length===31)presets["กำหนดเอง"]=s.customPreset.map(v=>Math.max(-12,Math.min(12,Number(v)||0)));
      if(Array.isArray(s.gains)&&s.gains.length===31)gains=s.gains.map(v=>Math.max(-12,Math.min(12,Number(v)||0)));
      if(modes[s.bandCount])bandCount=s.bandCount;
      if(s.fullEqMode!==undefined)fullEqMode=!!s.fullEqMode;
      if(s.peqBandCount!==undefined)peqBandCount=Math.max(1,Math.min(10,Math.round(Number(s.peqBandCount)||10)));
      if(Array.isArray(s.peqBands)&&s.peqBands.length){
        // Migrate older four-band saves without losing their existing settings;
        // initialize bands 5–10 from defaults on first launch after this update.
        peqBands=DEFAULT_PEQ_BANDS.map((defaults,i)=>{
          const b=s.peqBands[i]||defaults;
          return {
            freq:Math.max(20,Math.min(20000,Number(b.freq)||defaults.freq)),
            q:Math.max(PEQ_MIN_Q,Math.min(PEQ_MAX_Q,Number(b.q)||defaults.q)),
            gain:Math.max(PEQ_MIN_GAIN,Math.min(PEQ_MAX_GAIN,Number(b.gain)||0)),
            type:["Bell","Low Shelf","High Shelf"].includes(b.type)?b.type:"Bell",
            enabled:b.enabled!==false
          };
        });
      }
      peqBandCount=Math.max(1,Math.min(10,peqBandCount));
      if(s.instrumentEqEnabled!==undefined)instrumentEqEnabled=!!s.instrumentEqEnabled;
      if(s.instrumentEqSelected&&INSTRUMENT_CURVES[s.instrumentEqSelected])instrumentEqSelected=s.instrumentEqSelected;
      if(s.instrumentEqProfiles&&typeof s.instrumentEqProfiles==="object"){
        Object.keys(INSTRUMENT_CURVES).forEach(key=>{
          const saved=s.instrumentEqProfiles[key];
          instrumentEqProfiles[key]=Number.isFinite(Number(saved))?Math.max(-12,Math.min(12,Number(saved))):0;
        });
      }
      activePreset=s.activePreset||"กำหนดเอง";enabled=s.enabled!==false;
      bassProfile=["deep","soft","sub"].includes(s.bassProfile)?s.bassProfile:"off";
      bassProfileAmount=Math.max(0,Math.min(100,Number(s.bassProfileAmount??50)));
      const map={bassBoostSlider:"bass",midBoostSlider:"mid",trebleBoostSlider:"treble",preampSlider:"preamp",masterGainSlider:"master",masterBoostSlider:"boost",balanceSlider:"balance",deviceVolSlider:"device",subCutoffSlider:"cutoff",subGainSlider:"subGain"};
      Object.entries(map).forEach(([id,key])=>{if(s[key]!==undefined&&$(id))$(id).value=s[key];});
      subEnabled=!!s.sub;$("subToggle").checked=subEnabled;
    } catch (_) {}
  }

  window.addEventListener("no12:dsp-status",ev=>{
    const detail=ev?.detail||{};
    const status=$("engineModeLabel");
    if(status){
      status.textContent=detail.success
        ? (enabled?"DSP พร้อมทำงาน":"EQ Bypassed")
        : "DSP มีข้อผิดพลาด • "+String(detail.status||"ไม่ทราบสาเหตุ").slice(0,90);
      status.classList.toggle("off",!detail.success);
    }
    if(!detail.success)console.error("[T Equalizer Pro] DSP status:",detail.status);
  });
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
    analyser.fftSize=2048;comp.threshold.value=-6;comp.knee.value=3;comp.ratio.value=16;comp.attack.value=.003;comp.release.value=.15;
    input.connect(pre);pre.connect(low);low.connect(mid);mid.connect(high);
    let last=high;eqFilters.forEach(f=>{last.connect(f);last=f;});
    last.connect(mix);last.connect(sub);sub.connect(subGain);subGain.connect(mix);
    if(panner){mix.connect(panner);panner.connect(comp);}else{mix.connect(comp);}
    comp.connect(analyser);analyser.connect(audio.destination);
    nodes={input,pre,low,mid,high,eqFilters,sub,subGain,mix,panner,comp,analyser};
    applyAudioSettings();return audio;
  }
  function estimateEqPeakBoostDb() {
    // Estimate the largest combined boost across the audible spectrum.
    // This is used only for output headroom, not to alter the EQ curve.
    let peakDb = 0;
    const bass = Math.max(0, Number($("bassBoostSlider")?.value || 0)) * TONE_RESPONSE_SCALE;
    const mid = Math.max(0, Number($("midBoostSlider")?.value || 0)) * TONE_RESPONSE_SCALE;
    const treble = Math.max(0, Number($("trebleBoostSlider")?.value || 0)) * TONE_RESPONSE_SCALE;
    const effectiveGains = getEffectiveGains();
    for (let i = 0; i < frequencies.length; i++) {
      const hz = frequencies[i];
      let bandDb = 0;
      for (let j = 0; j < frequencies.length; j++) {
        const octaveDistance = Math.log2(hz / frequencies[j]);
        const weight = Math.exp(-0.5 * Math.pow(octaveDistance / 0.30, 2));
        bandDb += (Number(effectiveGains[j]) || 0) * weight;
      }
      // Approximate the three broad tone controls at this frequency.
      const bassWeight = 1 / (1 + Math.pow(hz / 150, 2));
      const midWeight = Math.exp(-0.5 * Math.pow(Math.log2(hz / 1000) / 1.15, 2));
      const trebleWeight = 1 / (1 + Math.pow(3500 / hz, 2));
      const combined = bandDb + bass * bassWeight + mid * midWeight + treble * trebleWeight;
      peakDb = Math.max(peakDb, combined);
    }
    return peakDb;
  }
  // Coalesce rapid EQ drag events into one audio-parameter update per display frame.
  // Slider visuals and dB readouts still update immediately in the input handler.
  let eqAudioApplyFrame = 0;
  function scheduleEqAudioApply() {
    if (eqAudioApplyFrame) return;
    eqAudioApplyFrame = requestAnimationFrame(() => {
      eqAudioApplyFrame = 0;
      applyAudioSettings();
    });
  }

  function applyAudioSettings() {
    if(!nodes||!audio)return;
    const now=audio.currentTime, on=enabled;
    const manualPreamp = Number($("preampSlider").value) || 0;
    const masterDb = (Number($("masterGainSlider").value) || 0) + (Number($("masterBoostSlider").value) || 0);
    // Leave 1.5 dB of safety margin after the strongest combined EQ boost.
    // The preamp is reduced automatically so stronger EQ settings do not clip.
    const autoHeadroomDb = Math.max(0, estimateEqPeakBoostDb() + Math.max(0, masterDb) + 1.5);
    const safePreampDb = manualPreamp - autoHeadroomDb;
    nodes.pre.gain.setTargetAtTime(on?Math.pow(10,safePreampDb/20):1,now,.05);
    nodes.low.gain.setTargetAtTime(on?Number($("bassBoostSlider").value)*TONE_RESPONSE_SCALE:0,now,.05);
    nodes.mid.gain.setTargetAtTime(on?Number($("midBoostSlider").value)*TONE_RESPONSE_SCALE:0,now,.05);
    nodes.high.gain.setTargetAtTime(on?Number($("trebleBoostSlider").value)*TONE_RESPONSE_SCALE:0,now,.05);
    const effectiveGains = getEffectiveGains();
    nodes.eqFilters.forEach((f,i)=>f.gain.setTargetAtTime(on?effectiveGains[i]:0,now,.05));
    nodes.mix.gain.setTargetAtTime(on?Math.pow(10,masterDb/20):1,now,.05);
    if(nodes.panner)nodes.panner.pan.setTargetAtTime(Number($("balanceSlider").value)/100,now,.05);
    nodes.sub.frequency.setTargetAtTime(Number($("subCutoffSlider").value),now,.05);
    nodes.subGain.gain.setTargetAtTime(on&&subEnabled?Math.pow(10,(Number($("subGainSlider").value)*SUB_RESPONSE_SCALE)/20):0,now,.05);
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


  let capturePolling = false, captureTimer = null, captureStarting = false, captureStartedAt = 0;
  let captureFallbackAttempted = false, captureFallbackError = "";
  function setMusicStatus(message, live=false) {
    const label=$("musicStatusText"), dot=$("musicStatusDot");
    if(label)label.textContent=message;
    if(dot)dot.classList.toggle("live",!!live);
  }
  // Spectrum display controls: visibility and visual gain are saved locally.
  const spectrumCurve = new Array(48).fill(0);
  let spectrumLatestValues = [];
  let spectrumLatestFrequencyValues = [];
  let spectrumLatestPeakFrequencies = [];
  let spectrumLatestSignal = false;
  // EQ-only signal hysteresis: brief FFT dips must not blank the meter.
  let spectrumEqSignalActive = false;
  let spectrumEqSignalHoldUntil = 0;
  let spectrumDeviceVolumeScale = 1;
  let spectrumDeviceVolumePercent = 100;
  let spectrumVolumeLastReadAt = 0;
  let spectrumRenderFrame = 0;
  let spectrumLastFrameAt = 0;
  function canRenderMusicSpectrum() {
    const canvas=$("musicSpectrumCanvas");
    return !!canvas&&capturePolling&&!document.hidden&&spectrumVisible&&canvas.getClientRects().length>0;
  }
  function runSpectrumRenderFrame(timestamp) {
    spectrumRenderFrame = 0;
    if (!canRenderMusicSpectrum()) return;
    if (timestamp - spectrumLastFrameAt >= 33) {
      spectrumLastFrameAt = timestamp;
      drawMusicSpectrum(spectrumLatestValues, spectrumLatestSignal);
    }
    spectrumRenderFrame = requestAnimationFrame(runSpectrumRenderFrame);
  }
  function startSpectrumRender() {
    if (canRenderMusicSpectrum()&&!spectrumRenderFrame) spectrumRenderFrame = requestAnimationFrame(runSpectrumRenderFrame);
  }
  function stopSpectrumRender() {
    if (spectrumRenderFrame) cancelAnimationFrame(spectrumRenderFrame);
    spectrumRenderFrame = 0;
  }
  let spectrumSensitivity = 1.8;
  let spectrumMeterMode = "all";
  let spectrumResponseMode = "normal";
  let spectrumPeaksVisible = true;
  try{const savedResponse=localStorage.getItem("thanadon-spectrum-response-mode");if(savedResponse==="frequency")spectrumResponseMode="frequency";}catch(_){}
  try{spectrumPeaksVisible=localStorage.getItem("thanadon-spectrum-peaks-visible")!=="0";}catch(_){spectrumPeaksVisible=true;}
  let spectrumVisible = true;
  function setSpectrumMeterMode(mode){
    spectrumMeterMode=mode==="bass"?"bass":"all";
    const select=$("spectrumMeterMode");
    if(select)select.value=spectrumMeterMode;
    try{localStorage.setItem("thanadon-spectrum-meter-mode",spectrumMeterMode);}catch(_){}
    updateEqModeStatus(spectrumLatestSignal);
    updateEqSpectrumMeters(spectrumLatestValues,spectrumLatestSignal);
  }
  function setSpectrumVisible(visible){
    spectrumVisible=!!visible;
    const visual=$("musicSpectrumVisual"),button=$("spectrumVisibilityBtn");
    if(visual)visual.hidden=!spectrumVisible;
    if(button){button.textContent=spectrumVisible?"ซ่อนคลื่นเสียง":"แสดงคลื่นเสียง";button.setAttribute("aria-pressed",String(spectrumVisible));}
    try{localStorage.setItem("thanadon-spectrum-visible",spectrumVisible?"1":"0");}catch(_){}
  }
  function setSpectrumSensitivity(value){
    spectrumSensitivity=Math.max(1,Math.min(3,Number(value)||1.8));
    const slider=$("spectrumSensitivity"),label=$("spectrumSensitivityValue");
    if(slider)slider.value=String(spectrumSensitivity);
    if(label)label.textContent=spectrumSensitivity.toFixed(1)+"×";
    try{localStorage.setItem("thanadon-spectrum-sensitivity",String(spectrumSensitivity));}catch(_){}
  }
  // Estimate the app's EQ curve for the visualizer when native capture is pre-DSP.
  // This is a display estimate, not a microphone measurement of the speaker output.
  function getSpectrumAdjustmentDb(hz) {
    if(!enabled)return 0;
    const bell=(center,width)=>Math.exp(-0.5*Math.pow(Math.log2(hz/center)/width,2));
    const bass=(Number($("bassBoostSlider")?.value)||0)*TONE_RESPONSE_SCALE*bell(90,1.05);
    const mid=(Number($("midBoostSlider")?.value)||0)*TONE_RESPONSE_SCALE*bell(1000,1.25);
    const treble=(Number($("trebleBoostSlider")?.value)||0)*TONE_RESPONSE_SCALE*bell(8000,1.15);
    const bands=getEffectiveGains();
    let bandDb=0,total=0;
    for(let i=0;i<Math.min(frequencies.length,bands.length);i++){
      const weight=bell(frequencies[i],.32);
      bandDb+=(Number(bands[i])||0)*weight;total+=weight;
    }
    bandDb=total?bandDb/total:0;
    const subOn=subEnabled&&hz<=Number($("subCutoffSlider")?.value||80);
    const subDb=subOn?(Number($("subGainSlider")?.value)||0)*SUB_RESPONSE_SCALE:0;
    const masterDb=(Number($("preampSlider")?.value)||0)
      +(Number($("masterGainSlider")?.value)||0)
      +(Number($("masterBoostSlider")?.value)||0);
    return bandDb+bass+mid+treble+subDb+masterDb;
  }

  function eqSpectrumColor(position) {
    const stops=["#3978ff","#20c9ff","#20e2c2","#9be94b","#ffe04a","#ff9a35","#ff5266","#df4cff"];
    const p=Math.max(0,Math.min(1,position))*(stops.length-1);
    const i=Math.min(stops.length-2,Math.floor(p)),t=p-i;
    const hex=s=>[1,3,5].map(k=>parseInt(s.slice(k,k+2),16));
    const a=hex(stops[i]),b=hex(stops[i+1]);
    return "rgb("+a.map((v,n)=>Math.round(v+(b[n]-v)*t)).join(",")+")";
  }
  function updateEqModeStatus(hasSignal=spectrumLatestSignal) {
    const status=$("eqModeStatus");
    if(!status)return;
    const response=status.querySelector("[data-status-response]");
    const range=status.querySelector("[data-status-range]");
    const view=status.querySelector("[data-status-view]");
    const signal=status.querySelector("[data-status-signal]");
    const peaks=status.querySelector("[data-status-peaks]");
    if(response)response.textContent="RESPONSE: "+(spectrumResponseMode==="frequency"?"FREQUENCY":"NORMAL");
    if(range)range.textContent=spectrumMeterMode==="bass"?"RANGE: BASS ONLY • 20–160 Hz":"RANGE: FULL SPECTRUM • 20 Hz–20 kHz";
    if(view)view.textContent="VIEW: "+(fullEqMode?"FULL EQ":"SCROLL EQ");
    if(signal)signal.textContent=hasSignal&&spectrumLatestValues.length?"SIGNAL: LIVE":"SIGNAL: WAITING";
    if(peaks){
      peaks.hidden=!spectrumPeaksVisible;
      peaks.style.display=spectrumPeaksVisible?"":"none";
      if(spectrumPeaksVisible){
        const strongest=spectrumLatestPeakFrequencies.map((hz,i)=>({hz:Number(hz)||0,level:Number(spectrumLatestFrequencyValues[i])||0}))
          .filter(item=>item.hz>=17.8&&item.level>0).sort((a,b)=>b.level-a.level).slice(0,3);
        const formatHz=hz=>hz>=1000?(hz/1000).toFixed(hz>=10000?1:2)+" kHz":hz.toFixed(1)+" Hz";
        peaks.textContent=(spectrumResponseMode==="frequency"?"ACTIVE BANDS: ":"PEAKS: ")+(strongest.length?strongest.map(item=>formatHz(item.hz)).join(" / "):"—");
      }
    }
  }
  // The EQ meter is intentionally instantaneous, like a hardware amplifier meter.
  // A short signal hold is handled separately so brief capture dips do not blank all bands.
  function updateEqSignalGate(captureActive, volumePercent, inputRms, peak, average) {
    const now=Date.now();
    if(!captureActive||volumePercent<=0){
      spectrumEqSignalActive=false;
      spectrumEqSignalHoldUntil=0;
      return false;
    }
    const strongSignal=inputRms>0.00012||(peak>=3&&average>=0.8);
    const quietSignal=inputRms<0.00007&&(peak<2||average<0.45);
    if(!spectrumEqSignalActive){
      if(strongSignal){
        spectrumEqSignalActive=true;
        spectrumEqSignalHoldUntil=now+220;
      }
      return spectrumEqSignalActive;
    }
    if(strongSignal){
      spectrumEqSignalHoldUntil=now+220;
      return true;
    }
    if(!quietSignal||now<spectrumEqSignalHoldUntil)return true;
    spectrumEqSignalActive=false;
    spectrumEqSignalHoldUntil=0;
    return false;
  }

  function updateEqSpectrumMeters(values,hasSignal) {
    const source=spectrumResponseMode==="frequency"&&Array.isArray(spectrumLatestFrequencyValues)&&spectrumLatestFrequencyValues.length
      ? spectrumLatestFrequencyValues
      : (Array.isArray(values)?values:[]);
    const active=!!hasSignal&&source.length>0;
    updateEqModeStatus(active);
    const bands=document.querySelectorAll(".eq-console-band");
    for(let b=0;b<bands.length;b++){
      const cell=bands[b],meter=cell.querySelector(".eq-console-spectrum-meter");
      if(!meter)continue;
      const freq=Number(cell.dataset.eqFrequency)||20;
      const position=Math.max(0,Math.min(1,Math.log(freq/20)/Math.log(20000/20)));
      // Native capture arrays are aligned to the app's 31 actual EQ center frequencies.
      // Use that exact band index in NORMAL mode too; a uniformly spaced logarithmic
      // estimate shifts several mid/high bands and can make NORMAL/FREQUENCY look identical.
      const exactBandIndex=frequencies.indexOf(freq);
      const center=source.length
        ? (source.length===31&&exactBandIndex>=0?exactBandIndex:position*(source.length-1))
        : 0;
      let energy=0,total=0;
      if(source.length&&spectrumResponseMode==="frequency"){
        // FREQUENCY mode uses the exact native EQ center whenever available.
        const exactIndex=frequencies.indexOf(freq);
        const validSpectrum=source.length===31
          && Array.isArray(spectrumLatestPeakFrequencies)
          && spectrumLatestPeakFrequencies.length===31
          && exactIndex>=0;
        if(validSpectrum){
          const peakHz=Number(spectrumLatestPeakFrequencies[exactIndex])||0;
          const lower=exactIndex===0
            ? frequencies[0]*frequencies[0]/Math.sqrt(frequencies[0]*frequencies[1])
            : Math.sqrt(frequencies[exactIndex-1]*frequencies[exactIndex]);
          const upper=exactIndex===frequencies.length-1
            ? frequencies[exactIndex]*frequencies[exactIndex]/Math.sqrt(frequencies[exactIndex-1]*frequencies[exactIndex])
            : Math.sqrt(frequencies[exactIndex]*frequencies[exactIndex+1]);
          // Fail closed: never light a band unless native FFT reports a peak
          // inside that band's geometric frequency interval.
          energy=Number.isFinite(peakHz)&&peakHz>=lower&&peakHz<upper
            ? Math.max(0,Number(source[exactIndex])||0)
            : 0;
        }else{
          energy=0;
        }
        total=1;
      }else if(source.length){
        // NORMAL mode keeps its existing neighboring-bin blend.
        const nearest=Math.round(center);
        for(let offset=-1;offset<=1;offset++){
          const index=Math.max(0,Math.min(source.length-1,nearest+offset));
          const weight=offset===0?2:1;
          energy+=(Number(source[index])||0)*weight;total+=weight;
        }
      }
      const meterEnergy=spectrumMeterMode==="bass"
        ? (freq<=160?(total?energy/total:0):0)
        : (total?energy/total:0);
      const raw=active?Math.max(0,Math.min(100,meterEnergy*spectrumSensitivity*spectrumDeviceVolumeScale)):0;
      const level=raw<1?0:Math.max(1,Math.min(14,Math.ceil(raw/100*14)));
      // One continuous gradient bar; clip its height directly with no frame animation.
      meter.dataset.level=String(level);
      meter.style.clipPath="inset("+((1-level/14)*100)+"% 0 0 0)";
      meter.style.webkitClipPath=meter.style.clipPath;
      meter.classList.toggle("is-active",level>0);
    }
    const consoleRoot=document.querySelector(".eq-console");
    if(consoleRoot&&consoleRoot.dataset.signal!==String(active)){
      consoleRoot.dataset.signal=String(active);
      consoleRoot.classList.toggle("has-signal",active);
    }
  }

  function drawMusicSpectrum(values, hasSignal) {
    const canvas=$("musicSpectrumCanvas");
    if(!canvas)return;
    const rect=canvas.getBoundingClientRect();
    if(rect.width<2||rect.height<2)return;
    const dpr=Math.max(1,Math.min(2,window.devicePixelRatio||1));
    const width=Math.round(rect.width*dpr),height=Math.round(rect.height*dpr);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    const ctx=canvas.getContext("2d");
    if(!ctx)return;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const w=rect.width,h=rect.height;
    ctx.clearRect(0,0,w,h);
    const source=Array.isArray(values)?values:[];
    const count=spectrumCurve.length;
    const side=12,centerY=h*.53,usableW=Math.max(1,w-side*2);
    const active=!!hasSignal&&source.length>0;
    const points=[];
    for(let i=0;i<count;i++){
      const position=i/(count-1);
      const sourceIndex=Math.min(source.length-1,Math.floor(position*Math.max(1,source.length-1)));
      let raw=active?Number(source[sourceIndex])||0:0;
      raw=Math.max(0,Math.min(100,raw*spectrumSensitivity*spectrumDeviceVolumeScale));
      if(active&&enabled){
        const hz=20*Math.pow(1000,position);
        raw=Math.max(0,Math.min(100,raw+getSpectrumAdjustmentDb(hz)*1.2));
      }
      const target=active?raw:0;
      spectrumCurve[i]+=(target-spectrumCurve[i])*(target > spectrumCurve[i] ? 0.52 : 0.28);
      if(!active&&spectrumCurve[i]<.2)spectrumCurve[i]=0;
      const x=side+position*usableW;
      const y=centerY-(spectrumCurve[i]/100)*(h*.39);
      points.push({x,y});
    }
    // Subtle frequency guide, not the former bar-style visualizer.
    ctx.strokeStyle="rgba(120,170,190,.13)";
    ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(side,centerY);ctx.lineTo(w-side,centerY);ctx.stroke();
    const glow=active?1:.22;
    const drawWave=(offset,stroke,width,blur,alpha)=>{
      ctx.save();
      ctx.globalAlpha=alpha*glow;
      ctx.strokeStyle=stroke;
      ctx.lineWidth=width;
      ctx.lineJoin="round";
      ctx.lineCap="round";
      ctx.shadowColor=stroke;
      ctx.shadowBlur=blur;
      ctx.beginPath();
      points.forEach((p,i)=>{
        const y=centerY+(p.y-centerY)*offset;
        if(i===0)ctx.moveTo(p.x,y);else ctx.lineTo(p.x,y);
      });
      ctx.stroke();
      ctx.restore();
    };
    // Neon underglow plus a crisp mint waveform, driven by live playback spectrum.
    drawWave(1.28,"#087cff",5,18,.48);
    drawWave(1,"#28ffd0",2.6,13,.95);
    drawWave(.72,"#a1fff0",1.1,7,.72);
    if(active){
      const first=points[0],last=points[points.length-1];
      const fill=ctx.createLinearGradient(0,0,0,h);
      fill.addColorStop(0,"rgba(38,255,208,.20)");
      fill.addColorStop(1,"rgba(38,255,208,0)");
      ctx.save();ctx.globalAlpha=.8;ctx.fillStyle=fill;
      ctx.beginPath();ctx.moveTo(first.x,centerY);
      points.forEach((p,i)=>{if(i===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);});
      ctx.lineTo(last.x,centerY);ctx.closePath();ctx.fill();ctx.restore();
    }
    const deck=document.querySelector(".eq-console");
    if(deck)deck.classList.toggle("has-signal",active);
  }
  async function pollPlaybackCapture() {
    if(!capturePolling)return;
    const plugin=getPlugin();
    try {
      if(!plugin?.getVisualizerData)throw new Error("ไม่พบระบบอ่านคลื่นเสียงใน APK");
      const result=await plugin.getVisualizerData({frequencyMode:spectrumResponseMode==="frequency"});
      // Frequency mode stays on high-resolution MediaProjection; coarse Output Mix is normal-mode fallback only.
      // Playback capture can be pre-device-volume; read Android's actual output
      // level periodically so the visualizer follows hardware volume keys too.
      if(plugin?.getDeviceVolume&&Date.now()-spectrumVolumeLastReadAt>=500){
        spectrumVolumeLastReadAt=Date.now();
        try{
          const volume=await plugin.getDeviceVolume();
          if(volume?.available&&Number.isFinite(Number(volume.percent))){
            spectrumDeviceVolumePercent=Math.max(0,Math.min(100,Number(volume.percent)));
            spectrumDeviceVolumeScale=Math.pow(spectrumDeviceVolumePercent/100,1.35);
          }
        }catch(_){}
      }
      const values=Array.isArray(result?.spectrum)?result.spectrum:[];
      // Keep native capture alive at 0% volume; only mute the visual signal.
      const active=!!result?.active;
      const inputRms=Number(result?.inputRms)||0;
      const peak=values.reduce((m,v)=>Math.max(m,Number(v)||0),0);
      const average=values.length?values.reduce((sum,v)=>sum+Math.max(0,Number(v)||0),0)/values.length:0;
      // Ignore capture noise and hide bars at zero device volume without stopping capture.
      const signal=active&&spectrumDeviceVolumePercent>0&&(inputRms>0.00012||(peak>=3&&average>=0.8));
      const eqSignal=updateEqSignalGate(active,spectrumDeviceVolumePercent,inputRms,peak,average);
      const captureMode=String(result?.captureMode||"media_projection");
      // If playback capture is alive but returns silence, try Android Output Mix Visualizer once.
      // This remains subject to Android's normal audio-visualizer permission and device support.
      if(spectrumResponseMode!=="frequency"&&captureMode==="media_projection"&&active&&Number(result?.readCount)>0&&!signal&&spectrumDeviceVolumePercent>0&&!captureFallbackAttempted&&Date.now()-captureStartedAt>3500){
        captureFallbackAttempted=true;
        if(plugin?.startOutputMixCapture){
          try{await plugin.startOutputMixCapture();captureFallbackError="";setMusicStatus("กำลังสลับไปใช้ระบบจับเสียงสำรอง...");}
          catch(fallbackErr){captureFallbackError=String(fallbackErr?.message||fallbackErr||"ไม่ทราบสาเหตุ");console.warn("[No12] Output Mix fallback unavailable",fallbackErr);}
        }else captureFallbackError="APK นี้ไม่มีระบบจับเสียงสำรอง";
      }
      const nativeError=String(result?.captureError||"").trim();
      const nativeFailed=result?.captureStatus==="error";
      spectrumLatestValues = values;
      spectrumLatestFrequencyValues = Array.isArray(result?.frequencySpectrum)?result.frequencySpectrum:[];
      spectrumLatestPeakFrequencies = Array.isArray(result?.peakFrequenciesHz)?result.peakFrequenciesHz:[];
      spectrumLatestSignal = signal;
      updateEqSpectrumMeters(values,eqSignal);
      document.querySelector(".eq-console")?.classList.toggle("has-signal",eqSignal);
      updateBeatLightSignal(values,signal,inputRms);
      const beatStatus=$("beatLightStatus");
      if(beatStatus&&beatLightMode!=="off"&&signal&&beatStatus.dataset.state!=="active"){beatStatus.dataset.state="active";beatStatus.textContent="ไฟกำลังตอบสนองตามจังหวะเพลง";}
      startSpectrumRender();
      if(nativeFailed){
        capturePolling=false;clearTimeout(captureTimer);stopSpectrumRender();
        setCaptureButtonState("idle");
        setMusicStatus("ระบบจับเสียงผิดพลาด: "+(nativeError||"ไม่ทราบสาเหตุ"));
      } else if(captureMode==="output_mix_visualizer"&&Number(result?.readCount)>0&&!signal){
        setMusicStatus("ระบบจับเสียงสำรองทำงาน • ยังไม่พบสัญญาณเสียง");
      } else if(captureFallbackError){
        setMusicStatus("จับเสียงจากแอปต้นทางไม่ได้ • ระบบสำรองใช้ไม่ได้: "+captureFallbackError);
      } else if(captureMode==="media_projection"&&active&&Number(result?.readCount)>0&&!signal&&Date.now()-captureStartedAt>2500){
        setMusicStatus("ระบบจับเสียงทำงาน • ยังไม่ได้รับเสียงจากแอปต้นทาง");
      } else {
        setMusicStatus(!active?"ระบบจับเสียงหยุดทำงาน":signal?"กำลังเล่นเพลง • พบสัญญาณเสียง":"กำลังจับเสียง • รอเพลงเล่น",signal);
        if(!active && Date.now()-captureStartedAt < 8000){
          setMusicStatus("กำลังเริ่มระบบจับเสียง...");
        } else if(!active){
          capturePolling=false;clearTimeout(captureTimer);stopSpectrumRender();
          setCaptureButtonState("idle");
          setMusicStatus("ระบบจับเสียงหยุดทำงาน • ลองเริ่มใหม่");
        }
      }
    } catch(err) {
      setMusicStatus("อ่านสัญญาณเสียงไม่ได้");
      console.warn("[No12] Visualizer polling failed",err);
    }
    if(capturePolling)captureTimer=setTimeout(pollPlaybackCapture,60);
  }
  function setCaptureButtonState(state) {
    const startButtons=[$("startMusicCaptureBtn"),$("beatLightCaptureBtn")].filter(Boolean);
    const stopButtons=[$("stopMusicCaptureBtn"),$("beatLightStopCaptureBtn")].filter(Boolean);
    const labels={idle:"อนุญาตจับเสียง",requesting:"กำลังขออนุญาต...",active:"อนุญาตแล้ว • กำลังจับเสียง"};
    startButtons.forEach(button=>{
      button.textContent=labels[state]||labels.idle;
      button.disabled=state!=="idle";
      button.setAttribute("aria-label",labels[state]||labels.idle);
      button.title=state==="idle"?"กดเพื่อเปิดหน้าต่างอนุญาตจับเสียงของ Android":labels[state]||labels.idle;
    });
    stopButtons.forEach(button=>{button.disabled=state!=="active";});
  }
  async function startPlaybackCapture() {
    if(captureStarting||capturePolling)return;
    captureStarting=true;captureFallbackAttempted=false;captureFallbackError="";setCaptureButtonState("requesting");setMusicStatus("กำลังตรวจสอบสิทธิ์จับเสียง...");
    const plugin=getPlugin();
    if(!plugin?.startPlaybackCapture){captureStarting=false;setCaptureButtonState("idle");setMusicStatus("ไม่พบระบบจับเสียงภายในใน APK นี้");notify("ไม่พบ Native Internal Audio Capture");return;}
    setMusicStatus("กรุณากดอนุญาตในหน้าต่าง Android ที่แสดงขึ้นมา...");
    try {
      await plugin.startPlaybackCapture();
      captureStartedAt=Date.now();capturePolling=true;setCaptureButtonState("active");
      setMusicStatus("อนุญาตจับเสียงแล้ว • กำลังรอสัญญาณเสียง");
      const beatStatus=$("beatLightStatus");if(beatStatus&&beatLightMode!=="off")beatStatus.textContent="กำลังรอสัญญาณเพลงเพื่อขับไฟวิ่ง";
      $("musicCaptureHint").textContent="อนุญาตแล้ว • Android อาจจำกัดบางแอปต้นทาง • แอปนี้อ่านเฉพาะเสียง ไม่บันทึกภาพหน้าจอ";
      pollPlaybackCapture();
    } catch(err) {
      setCaptureButtonState("idle");
      const detail=String(err?.message||err||"ไม่ทราบสาเหตุ");
      setMusicStatus("ยังไม่ได้อนุญาตจับเสียง: "+detail);
      notify("อนุญาตจับเสียงไม่สำเร็จ: "+detail);
      console.error("[No12] startPlaybackCapture failed",err);
    } finally {captureStarting=false;}
  }
  async function stopPlaybackCapture() {
    capturePolling=false;captureFallbackAttempted=false;captureFallbackError="";clearTimeout(captureTimer);stopSpectrumRender();
    try {const plugin=getPlugin();if(plugin?.stopPlaybackCapture)await plugin.stopPlaybackCapture();}catch(err){console.warn("[No12] Stop capture failed",err);}

    updateEqSpectrumMeters([],false);drawMusicSpectrum([],false);updateBeatLightSignal([],false);setMusicStatus("หยุดจับเสียงภายในแล้ว");
    const beatStatus=$("beatLightStatus");if(beatStatus&&beatLightMode!=="off")beatStatus.textContent="รอเพลงเล่น • ไฟจะตอบสนองเมื่อมีสัญญาณเสียง";
    setCaptureButtonState("idle");
  }

  let nowPlayingTimer = null, nowPlayingBusy = false;
  function setNowPlayingVisible(visible) {
    const enabled = !!visible;
    const toggle = $("nowPlayingToggle");
    if (toggle) toggle.checked = enabled;
    const row = document.querySelector("#nowPlayingCard .now-playing-row");
    const status = $("nowPlayingStatus");
    const state = $("nowPlayingState");
    if (row) row.hidden = !enabled;
    if (status && !enabled) status.textContent = "ปิดการแสดงข้อมูลเพลงแล้ว";
    if (state && !enabled) state.textContent = "ปิดอยู่";
    try { localStorage.setItem("no12-now-playing-enabled", enabled ? "1" : "0"); } catch (_) {}
    if (enabled) {
      if (nowPlayingTimer) clearInterval(nowPlayingTimer);
      refreshNowPlaying();
      nowPlayingTimer = setInterval(refreshNowPlaying, 1800);
    } else if (nowPlayingTimer) {
      clearInterval(nowPlayingTimer);
      nowPlayingTimer = null;
    }
  }

  function setNowPlayingAppTheme(packageName, appName) {
    const card = $("nowPlayingCard");
    if (!card) return;
    const pkg = String(packageName || "").toLowerCase();
    const label = String(appName || "").toLowerCase();
    const themes = [
      { match: p => p.includes("youtube.music") || p.includes("youtube"), colors:["#ff0033","#ff5a36"] },
      { match: p => p.includes("spotify"), colors:["#1ed760","#0b8f49"] },
      { match: p => p.includes("tiktok") || p.includes("musically"), colors:["#25f4ee","#fe2c55"] },
      { match: p => p.includes("soundcloud"), colors:["#ff5500","#ff9a24"] },
      { match: p => p.includes("netflix"), colors:["#e50914","#8b0000"] },
      { match: p => p.includes("apple.android.music") || p.includes("music"), colors:["#fa2d55","#a855f7"] },
      { match: p => p.includes("amazon") && p.includes("music"), colors:["#25a7e8","#5bd5e8"] },
      { match: p => p.includes("deezer"), colors:["#a238ff","#ff4f9a"] },
      { match: p => p.includes("facebook") || p.includes("instagram"), colors:["#0866ff","#d946ef"] },
      { match: p => p.includes("chrome") || p.includes("browser"), colors:["#4285f4","#34a853"] }
    ];
    let selected = themes.find(t => t.match(pkg));
    if (!selected) selected = themes.find(t => label.includes("youtube") ? t.colors[0] === "#ff0033" : label.includes("spotify") ? t.colors[0] === "#1ed760" : false);
    const colors = selected ? selected.colors : ["var(--accent-primary)","var(--accent-secondary)"];
    card.style.setProperty("--np-accent", colors[0]);
    card.style.setProperty("--np-accent-2", colors[1]);
    card.dataset.sourceApp = pkg || label || "default";
  }

  function setNowPlayingArtwork(dataUrl) {
    const img = $("nowPlayingArtwork");
    const fallback = $("nowPlayingArtworkFallback");
    if (!img) return;
    const value = typeof dataUrl === "string" && dataUrl.startsWith("data:image/") ? dataUrl : "";
    if (value) {
      if (img.src !== value) img.src = value;
      img.hidden = false;
      if (fallback) fallback.hidden = true;
    } else {
      img.removeAttribute("src");
      img.hidden = true;
      if (fallback) fallback.hidden = false;
    }
  }
  function forceNowPlayingGlassButtons() {
    ["nowPlayingPrevBtn","nowPlayingPlayPauseBtn","nowPlayingNextBtn"].forEach(id => {
      const button = $(id);
      if (!button) return;
      button.classList.remove("accent");
      button.style.setProperty("background", "rgba(255,255,255,.075)", "important");
      button.style.setProperty("background-image", "none", "important");
      button.style.setProperty("border", "1px solid rgba(255,255,255,.16)", "important");
      button.style.setProperty("color", "#fff", "important");
      button.style.setProperty("box-shadow", "none", "important");
      button.style.setProperty("filter", "none", "important");
      button.style.setProperty("appearance", "none");
      button.style.setProperty("-webkit-appearance", "none");
    });
  }
  async function refreshNowPlaying() {
    if (nowPlayingBusy || !$("nowPlayingToggle")?.checked) return;
    const plugin = getPlugin();
    if (!plugin?.getNowPlaying) {
      if ($("nowPlayingStatus")) $("nowPlayingStatus").textContent = "ฟังก์ชันนี้ใช้งานผ่าน APK Android";
      return;
    }
    nowPlayingBusy = true;
    forceNowPlayingGlassButtons();
    try {
      const info = await plugin.getNowPlaying();
      const permissionBtn = $("nowPlayingPermissionBtn");
      if (permissionBtn) permissionBtn.hidden = !!info.permissionGranted;
      if (!info.permissionGranted) {
        setNowPlayingAppTheme("", "");
        setNowPlayingArtwork("");
        $("nowPlayingTitle").textContent = appText("ต้องอนุญาตก่อนใช้งาน");
        $("nowPlayingArtist").textContent = "ศิลปิน: —";
        $("nowPlayingAlbum").textContent = "อัลบั้ม: —";
        $("nowPlayingApp").textContent = "แอป: —";
        $("nowPlayingPackage").textContent = "Package: —";
        $("nowPlayingStatus").textContent = "เปิดสิทธิ์การเข้าถึงการแจ้งเตือนของ No12";
        $("nowPlayingState").textContent = "รออนุญาต";
        ["nowPlayingPrevBtn","nowPlayingPlayPauseBtn","nowPlayingNextBtn"].forEach(id => { const b = $(id); if (b) b.disabled = true; });
      } else if (info.hasMedia && (info.title || info.appName)) {
        setNowPlayingAppTheme(info.packageName, info.appName);
        setNowPlayingArtwork(info.artwork || "");
        $("nowPlayingTitle").textContent = info.title || appText("กำลังเล่นสื่อ");
        $("nowPlayingArtist").textContent = appText("ศิลปิน: ") + (info.artist || appText("ไม่มีข้อมูล"));
        $("nowPlayingAlbum").textContent = appText("อัลบั้ม: ") + (info.album || appText("ไม่มีข้อมูล"));
        $("nowPlayingApp").textContent = appText("แอป: ") + (info.appName || info.packageName || "ไม่ทราบชื่อ");
        $("nowPlayingPackage").textContent = appText("Package: ") + (info.packageName || appText("ไม่มีข้อมูล"));
        $("nowPlayingStatus").textContent = appText(info.playing ? "กำลังเล่นสื่ออยู่" : "พบสื่อในเครื่อง");
        $("nowPlayingState").textContent = info.playing ? "PLAYING" : "PAUSED";
        const pp = $("nowPlayingPlayPauseBtn"); if (pp) pp.innerHTML = info.playing ? '<span class="np-pause-icon" aria-hidden="true"></span>' : "▶";
        ["nowPlayingPrevBtn","nowPlayingPlayPauseBtn","nowPlayingNextBtn"].forEach(id => { const b = $(id); if (b) b.disabled = !info.hasMedia || !info.permissionGranted; });
      } else {
        setNowPlayingAppTheme("", "");
        setNowPlayingArtwork("");
        $("nowPlayingTitle").textContent = appText("ยังไม่มีเพลงหรือคลิปที่กำลังเล่น");
        $("nowPlayingArtist").textContent = "ศิลปิน: —";
        $("nowPlayingAlbum").textContent = "อัลบั้ม: —";
        $("nowPlayingApp").textContent = appText("แอป: ") + appText("รอ Media Session");
        $("nowPlayingPackage").textContent = "Package: —";
        $("nowPlayingStatus").textContent = appText("กำลังรอข้อมูลจาก Android");
        $("nowPlayingState").textContent = "ว่าง";
        ["nowPlayingPrevBtn","nowPlayingPlayPauseBtn","nowPlayingNextBtn"].forEach(id => { const b = $(id); if (b) b.disabled = true; });
        const pp = $("nowPlayingPlayPauseBtn"); if (pp) pp.textContent = "▶";
      }
    } catch (err) {
      console.warn("[No12] Now Playing refresh failed", err);
      if ($("nowPlayingStatus")) $("nowPlayingStatus").textContent = "อ่านข้อมูล Media Session ไม่สำเร็จ";
    } finally {
      forceNowPlayingGlassButtons();
      nowPlayingBusy = false;
    }
  }

  let audioOutputTimer = null, audioOutputBusy = false;
  async function refreshAudioOutputStatus() {
    const plugin = getPlugin();
    const title = $("audioOutputTitle"), detail = $("audioOutputDetail");
    const icon = $("audioOutputIcon"), indicator = $("audioOutputIndicator");
    if (!title || !detail || !icon || !indicator) return;
    if (!plugin?.getAudioOutputRoute) {
      title.textContent = "ตรวจสอบได้ใน APK Android เท่านั้น";
      detail.textContent = "ต้องใช้รุ่นที่ติดตั้งบน Android เพื่ออ่านอุปกรณ์เสียงจากระบบ";
      icon.textContent = "📱"; indicator.classList.add("off");
      return;
    }
    if (audioOutputBusy) return;
    audioOutputBusy = true;
    try {
      const route = await plugin.getAudioOutputRoute();
      const views = {
        bluetooth: ["🎧", "เชื่อมต่อ Bluetooth"],
        usb: ["🎛️", "ใช้อุปกรณ์ USB Audio"],
        wired: ["🎧", "เชื่อมต่อหูฟัง / อุปกรณ์แบบสาย"],
        hdmi: ["🔊", "เชื่อมต่อเอาต์พุต HDMI"],
        speaker: ["📱", "ใช้ลำโพงมือถือ"],
        unknown: ["❔", "ไม่สามารถตรวจสอบอุปกรณ์เสียงได้"]
      };
      const view = views[route?.kind] || views.unknown;
      icon.textContent = view[0];
      title.textContent = route?.label || view[1];
      detail.textContent = route?.detail || (route?.connected ? "ตรวจพบอุปกรณ์เสียงภายนอก" : "ไม่พบอุปกรณ์เสียงภายนอก");
      indicator.classList.toggle("off", route?.kind === "unknown");
      const panel = $("audioOutputStatus");
      if (panel) panel.dataset.outputKind = route?.kind || "unknown";
    } catch (err) {
      console.warn("[Thanadon] Audio output status failed", err);
      title.textContent = "อ่านสถานะอุปกรณ์เสียงไม่สำเร็จ";
      detail.textContent = "กำลังลองตรวจสอบใหม่อัตโนมัติ";
      icon.textContent = "⚠️"; indicator.classList.add("off");
    } finally {
      audioOutputBusy = false;
    }
  }

  function setupAudioOutputMonitor() {
    refreshAudioOutputStatus();
    if (audioOutputTimer) clearInterval(audioOutputTimer);
    audioOutputTimer = setInterval(() => {
      if (!document.hidden) refreshAudioOutputStatus();
    }, 2500);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) refreshAudioOutputStatus();
    });
    window.addEventListener("pageshow", refreshAudioOutputStatus);
  }


  // Microphone monitor: microphone audio is routed only through this app's gain stage.
  let micStream = null, micContext = null, micSource = null, micGainNode = null;
  let micGainPercent = 100;
  function updateMicGainUI() {
    const slider = $("micGainSlider"), value = $("micGainValue"), cardValue = $("micGainCardValue");
    if (slider) slider.value = String(micGainPercent);
    if (value) value.textContent = micGainPercent + "%";
    if (cardValue) cardValue.textContent = micGainPercent + "%";
    if (micGainNode && micContext) micGainNode.gain.setTargetAtTime(micGainPercent / 100, micContext.currentTime, 0.035);
  }
  async function startMicMonitor() {
    const status = $("micMonitorStatus"), start = $("startMicMonitorBtn"), stop = $("stopMicMonitorBtn");
    if (!navigator.mediaDevices?.getUserMedia) {
      if (status) status.textContent = "อุปกรณ์นี้ไม่รองรับการรับเสียงไมค์ใน WebView";
      return;
    }
    try {
      if (micStream) return;
      if (status) status.textContent = "กำลังขออนุญาตไมโครโฟน…";
      micStream = await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:false}});
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      micContext = new AudioCtx();
      if (micContext.state === "suspended") await micContext.resume();
      micSource = micContext.createMediaStreamSource(micStream);
      micGainNode = micContext.createGain();
      micGainNode.gain.value = micGainPercent / 100;
      micSource.connect(micGainNode);
      micGainNode.connect(micContext.destination);
      if (status) status.textContent = "กำลังส่งเสียงไมค์ผ่านแอป";
      if (start) start.disabled = true;
      if (stop) stop.disabled = false;
      notify("เปิดไมโครโฟนแล้ว • ควรใช้หูฟังเพื่อป้องกันเสียงหวีด");
    } catch (err) {
      console.warn("[Thanadon] Microphone monitor failed", err);
      if (micStream) micStream.getTracks().forEach(track => track.stop());
      micStream = null; micSource = null; micGainNode = null;
      if (status) status.textContent = err?.name === "NotAllowedError" ? "ไม่ได้รับอนุญาตใช้ไมโครโฟน" : "เปิดไมโครโฟนไม่สำเร็จ";
    }
  }
  async function stopMicMonitor() {
    if (micSource) { try { micSource.disconnect(); } catch (_) {} }
    if (micGainNode) { try { micGainNode.disconnect(); } catch (_) {} }
    if (micStream) micStream.getTracks().forEach(track => track.stop());
    micStream = null; micSource = null; micGainNode = null;
    if (micContext) { try { await micContext.close(); } catch (_) {} }
    micContext = null;
    if ($("micMonitorStatus")) $("micMonitorStatus").textContent = "ปิดอยู่";
    if ($("startMicMonitorBtn")) $("startMicMonitorBtn").disabled = false;
    if ($("stopMicMonitorBtn")) $("stopMicMonitorBtn").disabled = true;
  }
  function setupMicMonitor() {
    try { micGainPercent = Math.max(0, Math.min(200, Number(localStorage.getItem("thanadon-mic-gain") ?? 100))); } catch (_) { micGainPercent = 100; }
    updateMicGainUI();
    $("micGainSlider")?.addEventListener("input", event => {
      micGainPercent = Math.max(0, Math.min(200, Number(event.target.value) || 0));
      updateMicGainUI();
      try { localStorage.setItem("thanadon-mic-gain", String(micGainPercent)); } catch (_) {}
    });
    $("startMicMonitorBtn")?.addEventListener("click", startMicMonitor);
    $("stopMicMonitorBtn")?.addEventListener("click", stopMicMonitor);
    document.addEventListener("visibilitychange", () => { if (document.hidden && micStream) stopMicMonitor(); });
  }

  async function refreshDeviceVolume() {
    const slider = $("deviceVolSlider"), label = $("deviceVolVal"), plugin = getPlugin();
    if (!slider || !label) return;
    if (!plugin?.getDeviceVolume || !plugin?.setDeviceVolume) {
      slider.disabled = true;
      label.textContent = "ใช้ได้ใน APK Android";
      return;
    }
    try {
      const result = await plugin.getDeviceVolume();
      if (!result?.available || !Number.isFinite(Number(result.percent))) throw new Error("Device volume unavailable");
      slider.value = String(result.percent);
      slider.disabled = !!result.fixedVolume;
      label.textContent = result.fixedVolume ? "ล็อกโดยระบบ" : result.percent + "%";
    } catch (err) {
      slider.disabled = true;
      label.textContent = "อ่านระดับเสียงไม่ได้";
      console.warn("[No12] Initial device volume read failed", err);
    }
  }

  let bluetoothBatteryTimer = null, bluetoothBatteryBusy = false;
  async function refreshBluetoothBattery() {
    const name = $("bluetoothBatteryName"), value = $("bluetoothBatteryValue");
    const detail = $("bluetoothBatteryDetail"), bar = $("bluetoothBatteryBar");
    const extra = $("bluetoothBatteryExtra");
    const plugin = getPlugin();
    if (!name || !value || !detail || !bar) return;
    if (!plugin?.getBluetoothBatteryLevel) {
      name.textContent = "ต้องใช้ APK Android รุ่นใหม่";
      value.textContent = "—%";
      detail.textContent = "ฟังก์ชันอ่านแบตเตอรี่ Bluetooth ยังไม่พร้อมใช้งานในรุ่นนี้";
      return;
    }
    if (bluetoothBatteryBusy) return;
    bluetoothBatteryBusy = true;
    try {
      const result = await plugin.getBluetoothBatteryLevel();
      if (extra) {
        const connectedText = appText(result?.connected ? "เชื่อมต่ออยู่" : "ไม่ได้เชื่อมต่อ");
        const sourceText = result?.batterySource || "อุปกรณ์ไม่ได้ส่งข้อมูลระดับแบตเตอรี่";
        const connectionText = result?.connectionType || "Bluetooth";
        extra.textContent = appText("สถานะการเชื่อมต่อ: ") + connectedText
          + " • " + appText("ประเภท: ") + connectionText
          + " | " + appText("แหล่งข้อมูลแบตเตอรี่: ") + sourceText
          + " | " + appText("แรงดันไฟฟ้า: ไม่มีข้อมูลจากอุปกรณ์")
          + " | " + appText("อุณหภูมิแบตเตอรี่: ไม่มีข้อมูลจากอุปกรณ์")
          + " | " + appText("สถานะชาร์จ: ไม่มีข้อมูลจากอุปกรณ์")
          + " | " + appText("สุขภาพแบตเตอรี่: ไม่มีข้อมูลจากอุปกรณ์");
      }
      if (result?.permissionRequired) {
        name.textContent = "ต้องอนุญาตสิทธิ์อุปกรณ์ใกล้เคียง";
        value.textContent = "—%";
        detail.textContent = "กดตรวจแบตเตอรี่อีกครั้งและอนุญาต Bluetooth";
        bar.style.width = "0%";
      } else if (Number.isFinite(Number(result?.percent)) && Number(result.percent) >= 0) {
        const pct = Math.max(0, Math.min(100, Number(result.percent)));
        name.textContent = result.name || "อุปกรณ์ Bluetooth";
        value.textContent = pct + "%";
        detail.textContent = appText(result.supported ? "ระดับแบตเตอรี่ที่อุปกรณ์รายงานจริง" : "ไม่สามารถยืนยันระดับแบตเตอรี่ได้");
        bar.style.width = pct + "%";
      } else {
        name.textContent = result?.connected ? (result.name || "เชื่อมต่อ Bluetooth") : "ยังไม่พบอุปกรณ์ Bluetooth";
        value.textContent = "—%";
        detail.textContent = result?.detail || "อุปกรณ์นี้อาจไม่รองรับการรายงานเปอร์เซ็นต์แบตเตอรี่";
        bar.style.width = "0%";
      }
    } catch (err) {
      console.warn("[Thanadon] Bluetooth battery read failed", err);
      name.textContent = "อ่านแบตเตอรี่ไม่สำเร็จ";
      value.textContent = "—%";
      detail.textContent = "ตรวจสอบสิทธิ์อุปกรณ์ใกล้เคียงหรือเชื่อมต่อ Bluetooth ใหม่";
      bar.style.width = "0%";
    } finally { bluetoothBatteryBusy = false; }
  }
  function setupBluetoothBatteryMonitor() {
    $("refreshBluetoothBatteryBtn")?.addEventListener("click", refreshBluetoothBattery);
    refreshBluetoothBattery();
    if (bluetoothBatteryTimer) clearInterval(bluetoothBatteryTimer);
    bluetoothBatteryTimer = setInterval(() => { if (!document.hidden) refreshBluetoothBattery(); }, 15000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshBluetoothBattery(); });
  }

  function setupNowPlaying() {
    const toggle = $("nowPlayingToggle");
    const permissionBtn = $("nowPlayingPermissionBtn");
    if (!toggle || !permissionBtn) return;
    let saved = "1";
    try { saved = localStorage.getItem("no12-now-playing-enabled") ?? "1"; } catch (_) {}
    toggle.checked = saved !== "0";
    toggle.addEventListener("change", () => setNowPlayingVisible(toggle.checked));
    const bindTransport = (id, action) => {
      const button = $(id); if (!button) return;
      let pendingCommands = 0;
      button.addEventListener("click", () => {
        const plugin = getPlugin();
        if (!plugin?.controlNowPlaying) { notify("กรุณาใช้ APK Android รุ่นที่รองรับการควบคุมเพลง"); return; }
        // Keep the control tappable and show feedback immediately. Do not wait
        // for a metadata refresh before allowing the next user interaction.
        pendingCommands++;
        button.classList.add("np-command-active");
        button.setAttribute("aria-busy", "true");
        if (action === "playPause") {
          const state = $("nowPlayingState"), icon = $("nowPlayingPlayPauseBtn");
          const currentlyPlaying = state?.textContent === "PLAYING";
          if (state) state.textContent = currentlyPlaying ? "PAUSED" : "PLAYING";
          if (icon) icon.innerHTML = currentlyPlaying ? "▶" : '<span class="np-pause-icon" aria-hidden="true"></span>';
        }
        let command;
        try { command = plugin.controlNowPlaying({ action }); }
        catch (err) { command = Promise.reject(err); }
        Promise.resolve(command).then(result => {
          if (result?.success === false) {
            notify(result.message || "แอปต้นทางไม่รองรับคำสั่งนี้");
            refreshNowPlaying();
          } else {
            // Android updates MediaSession asynchronously; refresh in the
            // background so the tap itself never waits on the UI update.
            setTimeout(() => refreshNowPlaying(), 280);
          }
        }).catch(err => {
          console.warn("[No12] Media transport failed", err);
          notify("ส่งคำสั่งควบคุมเพลงไม่สำเร็จ");
          refreshNowPlaying();
        }).finally(() => {
          pendingCommands = Math.max(0, pendingCommands - 1);
          if (!pendingCommands) {
            button.classList.remove("np-command-active");
            button.removeAttribute("aria-busy");
          }
        });
      });
    };
    bindTransport("nowPlayingPrevBtn", "previous");
    bindTransport("nowPlayingPlayPauseBtn", "playPause");
    bindTransport("nowPlayingNextBtn", "next");
    permissionBtn.addEventListener("click", async () => {
      const plugin = getPlugin();
      if (!plugin?.openNotificationAccessSettings) {
        notify("ต้องติดตั้ง APK Android รุ่นที่รองรับ");
        return;
      }
      try { await plugin.openNotificationAccessSettings(); }
      catch (err) { console.warn("[No12] Notification access settings failed", err); }
    });
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && toggle.checked) refreshNowPlaying();
    });
    setNowPlayingVisible(toggle.checked);
  }




  // Speaker & headphone acoustic tools. Reuse buffers to avoid per-frame allocations.
  let analyzerStream=null, analyzerContext=null, analyzerSource=null, analyzerNode=null, analyzerFrame=0;
  let analyzerMicBusy=false, analyzerRmsBuffer=null, analyzerFreqBuffer=null, analyzerGeneration=0;
  let testAudioContext=null, testOscillator=null, testGain=null, testPanner=null, testNodes=[], testGeneration=0;
  const analyzerFmt = value => Number.isFinite(value) ? value.toFixed(1) : "—";
  function updateAnalyzerMeter(){
    if(!analyzerNode||!analyzerContext)return;
    analyzerNode.getFloatFrequencyData(analyzerFreqBuffer);
    analyzerNode.getFloatTimeDomainData(analyzerRmsBuffer);
    let sum=0;for(let i=0;i<analyzerRmsBuffer.length;i++)sum+=analyzerRmsBuffer[i]*analyzerRmsBuffer[i];
    const rms=Math.sqrt(sum/analyzerRmsBuffer.length);
    const dbfs=rms>0?20*Math.log10(rms):-120;
    const nyquist=analyzerContext.sampleRate/2;
    const bandDb=(lo,hi)=>{
      const start=Math.max(1,Math.floor(lo/nyquist*analyzerFreqBuffer.length));
      const end=Math.min(analyzerFreqBuffer.length-1,Math.ceil(hi/nyquist*analyzerFreqBuffer.length));
      let power=0,count=0;
      for(let i=start;i<=end;i++){const db=analyzerFreqBuffer[i];if(Number.isFinite(db)&&db>-120){power+=Math.pow(10,db/10);count++;}}
      return count?10*Math.log10(power/count):-120;
    };
    const set=(id,value)=>{const el=$(id);if(el)el.textContent=analyzerFmt(value)+" dBFS";};
    set("analyzerRms",dbfs);set("analyzerBass",bandDb(30,250));set("analyzerMid",bandDb(250,4000));set("analyzerTreble",bandDb(4000,Math.min(16000,nyquist)));
    const level=$("analyzerLevelBar");if(level)level.style.width=Math.max(0,Math.min(100,(dbfs+90)/90*100))+"%";
    const status=$("speakerAnalyzerStatus");
    if(status)status.textContent=dbfs>-75?"กำลังวิเคราะห์เสียงจากไมโครโฟน":"เปิดไมค์แล้ว • รอรับเสียง";
    analyzerFrame=requestAnimationFrame(updateAnalyzerMeter);
  }
  async function startSpeakerAnalyzer(){
    if(analyzerMicBusy||analyzerStream)return;
    analyzerMicBusy=true;
    const requestId=++analyzerGeneration;
    const status=$("speakerAnalyzerStatus");
    if(status)status.textContent="กำลังขออนุญาตไมโครโฟน…";
    try{
      if(!navigator.mediaDevices?.getUserMedia)throw new Error("WebView นี้ไม่รองรับไมโครโฟน");
      // Keep constraints minimal: some Android WebViews reject channelCount and
      // advanced processing flags even when microphone permission is available.
      const stream=await navigator.mediaDevices.getUserMedia({audio:true});
      if(requestId!==analyzerGeneration){stream.getTracks().forEach(t=>t.stop());return;}
      analyzerStream=stream;
      const Ctx=window.AudioContext||window.webkitAudioContext;
      if(!Ctx)throw new Error("อุปกรณ์ไม่รองรับ Web Audio");
      const ctx=new Ctx();
      analyzerContext=ctx;
      if(ctx.state==="suspended")await ctx.resume();
      if(requestId!==analyzerGeneration)throw new Error("ยกเลิกการวิเคราะห์แล้ว");
      analyzerSource=ctx.createMediaStreamSource(stream);
      analyzerNode=ctx.createAnalyser();
      analyzerNode.fftSize=2048;
      analyzerNode.smoothingTimeConstant=.65;
      analyzerRmsBuffer=new Float32Array(analyzerNode.fftSize);
      analyzerFreqBuffer=new Float32Array(analyzerNode.frequencyBinCount);
      analyzerSource.connect(analyzerNode);
      if($("startSpeakerAnalyzerBtn"))$("startSpeakerAnalyzerBtn").disabled=true;
      if($("stopSpeakerAnalyzerBtn"))$("stopSpeakerAnalyzerBtn").disabled=false;
      if(status)status.textContent="เปิดไมค์แล้ว • วางมือถือห่างลำโพงประมาณ 30–50 ซม.";
      updateAnalyzerMeter();
    }catch(err){
      if(analyzerStream)analyzerStream.getTracks().forEach(t=>t.stop());
      analyzerStream=null;analyzerSource=null;analyzerNode=null;analyzerRmsBuffer=null;analyzerFreqBuffer=null;
      if(analyzerContext){try{await analyzerContext.close();}catch(_){}analyzerContext=null;}
      if(status&&requestId===analyzerGeneration)status.textContent="เปิดตัววิเคราะห์ไม่ได้: "+(err?.message||"ตรวจสอบสิทธิ์ไมโครโฟน");
      console.warn("[Thanadon] Speaker analyzer failed",err);
    }finally{analyzerMicBusy=false;}
  }
  async function stopSpeakerAnalyzer(){
    ++analyzerGeneration;
    if(analyzerFrame)cancelAnimationFrame(analyzerFrame);
    analyzerFrame=0;
    const source=analyzerSource,stream=analyzerStream,ctx=analyzerContext;
    analyzerSource=null;analyzerStream=null;analyzerContext=null;analyzerNode=null;
    analyzerRmsBuffer=null;analyzerFreqBuffer=null;
    if(source){try{source.disconnect();}catch(_){}}
    if(stream)stream.getTracks().forEach(t=>t.stop());
    if(ctx&&ctx.state!=="closed"){try{await ctx.close();}catch(_){}}
    if($("startSpeakerAnalyzerBtn"))$("startSpeakerAnalyzerBtn").disabled=false;
    if($("stopSpeakerAnalyzerBtn"))$("stopSpeakerAnalyzerBtn").disabled=true;
    if($("speakerAnalyzerStatus"))$("speakerAnalyzerStatus").textContent="ปิดไมโครโฟนวิเคราะห์แล้ว";
    ["analyzerRms","analyzerBass","analyzerMid","analyzerTreble"].forEach(id=>{if($(id))$(id).textContent="— dBFS";});
    if($("analyzerLevelBar"))$("analyzerLevelBar").style.width="0%";
  }
  async function ensureTestAudio(){
    if(testAudioContext&&testAudioContext.state!=="closed"){
      if(testAudioContext.state==="suspended")await testAudioContext.resume();
      return testAudioContext;
    }
    const Ctx=window.AudioContext||window.webkitAudioContext;
    if(!Ctx)throw new Error("อุปกรณ์ไม่รองรับ Web Audio");
    const ctx=new Ctx();
    testAudioContext=ctx;
    if(ctx.state==="suspended")await ctx.resume();
    return ctx;
  }
  function stopAnalyzerTones(){
    ++testGeneration;
    const nodes=testNodes.slice();
    const osc=testOscillator;
    testNodes=[];testOscillator=null;testGain=null;testPanner=null;
    // Set gain to zero synchronously, then stop every source immediately.
    for(const node of nodes){
      try{
        if(node&&node.gain){node.gain.cancelScheduledValues(0);node.gain.value=0;}
        if(node&&typeof node.stop==="function")node.stop();
      }catch(_){}
    }
    // Disconnect regardless of whether onended fires (some WebViews delay it).
    for(const node of nodes){try{node.disconnect();}catch(_){}}
    if($("stopAnalyzerToneBtn"))$("stopAnalyzerToneBtn").disabled=true;
    if($("startSweepBtn"))$("startSweepBtn").disabled=false;
    if($("testLeftBtn"))$("testLeftBtn").disabled=false;
    if($("testRightBtn"))$("testRightBtn").disabled=false;
    if($("speakerTestStatus"))$("speakerTestStatus").textContent="สั่งหยุดเสียงแล้ว";
  }
  async function startFrequencySweep(){
    stopAnalyzerTones();
    const generation=testGeneration;
    let osc=null,gain=null;
    try{
      const ctx=await ensureTestAudio();
      if(generation!==testGeneration)return;
      // Resume again after the async boundary; Android WebView can suspend a
      // newly-created context even when the button was tapped by the user.
      if(ctx.state!=="running")await ctx.resume();
      if(ctx.state!=="running")throw new Error("ระบบเสียงยังไม่พร้อม (AudioContext ไม่ทำงาน)");
      const nyquist=ctx.sampleRate/2;
      const maxFrequency=Math.min(16000,nyquist*0.9);
      if(maxFrequency<=35)throw new Error("อัตราสุ่มเสียงของอุปกรณ์ไม่รองรับช่วงความถี่นี้");
      const now=ctx.currentTime;
      const duration=10;
      osc=ctx.createOscillator();
      gain=ctx.createGain();
      osc.type="sine";
      osc.frequency.setValueAtTime(35,now);
      osc.frequency.exponentialRampToValueAtTime(maxFrequency,now+duration);
      // The previous 0.018 amplitude was too quiet on many Android outputs.
      // Keep a conservative level and ramp smoothly to avoid clicks.
      gain.gain.setValueAtTime(0,now);
      gain.gain.linearRampToValueAtTime(0.06,now+0.12);
      gain.gain.setValueAtTime(0.06,now+duration-0.12);
      gain.gain.linearRampToValueAtTime(0,now+duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      testOscillator=osc;testGain=gain;testPanner=null;testNodes=[osc,gain];
      osc.onended=()=>{
        try{osc.disconnect();gain.disconnect();}catch(_){}
        if(testOscillator===osc){
          testOscillator=null;testGain=null;testNodes=[];
          if($("speakerTestStatus"))$("speakerTestStatus").textContent="Sweep เสร็จแล้ว";
          if($("stopAnalyzerToneBtn"))$("stopAnalyzerToneBtn").disabled=true;
          if($("startSweepBtn"))$("startSweepBtn").disabled=false;
        }
      };
      osc.start(now);
      osc.stop(now+duration+0.05);
      if($("startSweepBtn"))$("startSweepBtn").disabled=true;
      if($("stopAnalyzerToneBtn"))$("stopAnalyzerToneBtn").disabled=false;
      if($("speakerTestStatus"))$("speakerTestStatus").textContent="กำลังไล่ความถี่ 35 Hz–"+Math.round(maxFrequency)+" Hz • 10 วินาที";
    }catch(err){
      try{if(osc)osc.stop();}catch(_){}
      try{if(osc)osc.disconnect();if(gain)gain.disconnect();}catch(_){}
      if(generation===testGeneration)stopAnalyzerTones();
      const message="เริ่ม Sweep ไม่สำเร็จ: "+(err?.message||"ตรวจสอบระบบเสียง");
      if($("speakerTestStatus"))$("speakerTestStatus").textContent=message;
      notify(message);
      console.warn("[Thanadon] Frequency sweep failed",err);
    }
  }
  async function startStereoTest(side){
    stopAnalyzerTones();
    const generation=testGeneration;
    try{
      const ctx=await ensureTestAudio();
      if(generation!==testGeneration)return;
      // Ask Android/WebView for a two-channel destination where the route permits it.
      try{ctx.destination.channelCount=2;ctx.destination.channelCountMode="explicit";ctx.destination.channelInterpretation="speakers";}catch(_){}
      // A real 2-channel AudioBuffer is more reliable than relying on a
      // ChannelMerger whose channelCount behavior differs across WebViews.
      const frameCount=ctx.sampleRate;
      const buffer=ctx.createBuffer(2,frameCount,ctx.sampleRate);
      const activeChannel=side==="left"?0:1;
      const channelData=buffer.getChannelData(activeChannel);
      for(let i=0;i<frameCount;i++)channelData[i]=Math.sin(2*Math.PI*440*i/ctx.sampleRate)*.035;
      const source=ctx.createBufferSource();
      source.buffer=buffer;source.loop=true;
      source.connect(ctx.destination);
      testOscillator=source;testGain=null;testPanner=null;testNodes=[source];
      source.onended=()=>{
        try{source.disconnect();}catch(_){}
        if(testOscillator===source){testOscillator=null;testNodes=[];if($("stopAnalyzerToneBtn"))$("stopAnalyzerToneBtn").disabled=true;if($("testLeftBtn"))$("testLeftBtn").disabled=false;if($("testRightBtn"))$("testRightBtn").disabled=false;}
      };
      source.start();
      $("testLeftBtn").disabled=true;$("testRightBtn").disabled=true;$("stopAnalyzerToneBtn").disabled=false;
      const routeChannels=ctx.destination.channelCount;
      $("speakerTestStatus").textContent=(side==="left"?"กำลังทดสอบช่องซ้าย":"กำลังทดสอบช่องขวา")+" 440 Hz • สัญญาณ "+(side==="left"?"L เท่านั้น":"R เท่านั้น")+" • Output "+routeChannels+" ช่อง";
    }catch(err){if(generation===testGeneration)stopAnalyzerTones();notify("ทดสอบช่องเสียงไม่สำเร็จ: "+(err?.message||err));}
  }
  // Advanced measurement tools: relative acoustic measurements through the phone microphone.
  const responseFrequencies=[40,63,100,160,250,400,630,1000,1600,2500,4000,6300,10000,12500];
  let measurementStream=null,measurementContext=null,measurementSource=null,measurementAnalyser=null;
  let measurementOscillator=null,measurementGain=null,measurementRunId=0,measurementBusy=false;
  const measurementSleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  async function prepareMeasurement(){
    if(!navigator.mediaDevices?.getUserMedia)throw new Error("WebView นี้ไม่รองรับไมโครโฟน");
    const Ctx=window.AudioContext||window.webkitAudioContext;
    if(!Ctx)throw new Error("อุปกรณ์ไม่รองรับ Web Audio");
    const stream=await navigator.mediaDevices.getUserMedia({audio:true});
    const ctx=new Ctx();
    try{
      if(ctx.state!=="running")await ctx.resume();
      const source=ctx.createMediaStreamSource(stream),analyser=ctx.createAnalyser();
      analyser.fftSize=8192;analyser.smoothingTimeConstant=0;
      source.connect(analyser);
      measurementStream=stream;measurementContext=ctx;measurementSource=source;measurementAnalyser=analyser;
      return {ctx,analyser};
    }catch(err){stream.getTracks().forEach(t=>t.stop());try{await ctx.close();}catch(_){}throw err;}
  }
  function readMeasurementDb(analyser,frequency){
    const data=new Float32Array(analyser.frequencyBinCount);
    analyser.getFloatFrequencyData(data);
    const rate=measurementContext?.sampleRate||48000;
    const center=Math.round(frequency*analyser.fftSize/rate);
    let power=0,count=0;
    for(let i=Math.max(1,center-1);i<=Math.min(data.length-2,center+1);i++){
      if(Number.isFinite(data[i])){power+=Math.pow(10,data[i]/10);count++;}
    }
    return count?10*Math.log10(Math.max(power/count,1e-12)):-120;
  }
  function drawFrequencyResponse(values){
    const canvas=$("frequencyResponseCanvas");if(!canvas)return;
    const rect=canvas.getBoundingClientRect(),dpr=Math.min(2,window.devicePixelRatio||1);
    const w=Math.max(320,Math.round(rect.width*dpr)),h=Math.max(180,Math.round(rect.height*dpr));
    canvas.width=w;canvas.height=h;
    const c=canvas.getContext("2d");if(!c)return;
    const left=42,right=12,top=14,bottom=34,pw=w-left-right,ph=h-top-bottom;
    c.clearRect(0,0,w,h);c.font=(11*dpr)+"px sans-serif";c.lineWidth=1*dpr;
    for(let n=0;n<=4;n++){const y=top+ph*n/4;c.strokeStyle="rgba(150,165,190,.22)";c.beginPath();c.moveTo(left,y);c.lineTo(w-right,y);c.stroke();c.fillStyle="rgba(180,190,210,.8)";c.fillText((-10*n)+" dB",3*dpr,y+4*dpr);}
    const min=Math.min(...values.map(v=>v.db)),max=Math.max(...values.map(v=>v.db));
    const span=Math.max(12,max-min),floor=max-span;
    const pts=values.map((v,i)=>({x:left+(Math.log10(v.freq/responseFrequencies[0])/Math.log10(responseFrequencies.at(-1)/responseFrequencies[0]))*pw,y:top+ph-(v.db-floor)/span*ph}));
    c.strokeStyle="rgba(34,211,238,.95)";c.lineWidth=2.5*dpr;c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.stroke();
    c.fillStyle="rgba(255,106,43,.95)";pts.forEach(p=>{c.beginPath();c.arc(p.x,p.y,3*dpr,0,Math.PI*2);c.fill();});
    [40,100,1000,10000].forEach(f=>{const x=left+(Math.log10(f/40)/Math.log10(12500/40))*pw;c.fillStyle="rgba(180,190,210,.85)";c.fillText(f>=1000?(f/1000)+"k":String(f),x-9*dpr,h-9*dpr);});
  }
  async function releaseMeasurement(){
    const osc=measurementOscillator,gain=measurementGain,source=measurementSource,stream=measurementStream,ctx=measurementContext;
    measurementOscillator=null;measurementGain=null;measurementSource=null;measurementStream=null;measurementContext=null;measurementAnalyser=null;
    try{if(gain)gain.gain.setValueAtTime(0,ctx?.currentTime||0);}catch(_){}
    try{if(osc)osc.stop();}catch(_){}
    try{if(osc)osc.disconnect();if(gain)gain.disconnect();if(source)source.disconnect();}catch(_){}
    if(stream)stream.getTracks().forEach(t=>t.stop());
    if(ctx&&ctx.state!=="closed"){try{await ctx.close();}catch(_){}}
    measurementBusy=false;
    if($("stopAdvancedAnalysisBtn"))$("stopAdvancedAnalysisBtn").disabled=true;
    if($("frequencyResponseBtn"))$("frequencyResponseBtn").disabled=false;
    if($("thdAnalyzerBtn"))$("thdAnalyzerBtn").disabled=false;
  }
  async function stopAdvancedMeasurement(){
    ++measurementRunId;
    await releaseMeasurement();
    if($("frequencyResponseStatus"))$("frequencyResponseStatus").textContent="หยุดการวิเคราะห์แล้ว";
    if($("thdAnalyzerStatus"))$("thdAnalyzerStatus").textContent="หยุดการวิเคราะห์แล้ว";
  }
  function applyAutomaticEq(){
    // Build a smooth, conservative target curve from the user's tone controls.
    // No microphone sweep: this is an EQ optimizer, not a room/speaker measurement.
    const bass=Number($("bassBoostSlider")?.value||0);
    const mid=Number($("midBoostSlider")?.value||0);
    const treble=Number($("trebleBoostSlider")?.value||0);
    const amount=Math.max(0,Math.min(1,bassProfileAmount/100));
    const profileLift=bassProfile==="deep"?1.15*amount:bassProfile==="soft"?.75*amount:bassProfile==="sub"?1.0*amount:0;
    const gaussian=(hz,center,width)=>Math.exp(-0.5*Math.pow(Math.log2(hz/center)/width,2));
    const curve=frequencies.map(hz=>{
      const lowShelf=1.65*gaussian(hz,72,.95)+profileLift*gaussian(hz,bassProfile==="soft"?105:55,.8);
      const warmth=-.85*gaussian(hz,280,.72);
      const vocal=.85*gaussian(hz,1250,.9);
      const air=.65*gaussian(hz,8500,1.05);
      const toneBass=Math.max(-2,Math.min(2,bass*.22))*gaussian(hz,85,1.0);
      const toneMid=Math.max(-1.5,Math.min(1.5,mid*.2))*gaussian(hz,1100,1.05);
      const toneTreble=Math.max(-1.5,Math.min(1.5,treble*.18))*gaussian(hz,7000,1.0);
      const subsonic=hz<=25?-1.0:0;
      return Math.max(-6,Math.min(5,lowShelf+warmth+vocal+air+toneBass+toneMid+toneTreble+subsonic));
    });
    gains=curve;
    presets["กำหนดเอง"]=gains.slice();
    activePreset="กำหนดเอง";
    $("activePresetLabel").textContent="พรีเซ็ตปัจจุบัน: AUTO-EQ • สมดุลอัตโนมัติ";
    renderBands();renderPresets();applyAudioSettings();syncNative();persist();renderAdjustmentStatus();
    $("autoEqStatus").textContent="ปรับ EQ 31 แบนด์แล้ว • เบสแน่น กลางชัด แหลมไม่บาดหู • ระบบเผื่อ Headroom ป้องกันเสียงแตก";
    notify("AUTO-EQ ปรับกราฟ EQ อัตโนมัติแล้ว");
  }
  async function startFrequencyResponseAnalysis(){
    if(measurementBusy)return;
    measurementBusy=true;const run=++measurementRunId;
    $("frequencyResponseBtn").disabled=true;$("thdAnalyzerBtn").disabled=true;$("stopAdvancedAnalysisBtn").disabled=false;
    $("frequencyResponseStatus").textContent="กำลังขอสิทธิ์ไมโครโฟน…";
    try{
      const {ctx,analyser}=await prepareMeasurement();
      if(run!==measurementRunId){await releaseMeasurement();return;}
      const osc=ctx.createOscillator(),gain=ctx.createGain();
      osc.type="sine";osc.frequency.value=responseFrequencies[0];gain.gain.value=0;
      osc.connect(gain);gain.connect(ctx.destination);measurementOscillator=osc;measurementGain=gain;
      osc.start();gain.gain.setTargetAtTime(.025,ctx.currentTime,.04);
      const results=[];
      for(const frequency of responseFrequencies){
        if(run!==measurementRunId)return;
        osc.frequency.setTargetAtTime(frequency,ctx.currentTime,.025);
        await measurementSleep(260);
        if(run!==measurementRunId)return;
        let total=0;
        for(let n=0;n<3;n++){total+=readMeasurementDb(analyser,frequency);await measurementSleep(45);}
        results.push({freq:frequency,db:total/3});
        $("frequencyResponseStatus").textContent="กำลังวัด "+frequency+" Hz ("+results.length+"/"+responseFrequencies.length+")";
      }
      const reference=Math.max(...results.map(x=>x.db));
      const normalized=results.map(x=>({freq:x.freq,db:x.db-reference}));
      drawFrequencyResponse(normalized);
      const low=normalized.filter(x=>x.freq<=160),mid=normalized.filter(x=>x.freq>=400&&x.freq<=2500),high=normalized.filter(x=>x.freq>=4000);
      const avg=a=>a.length?a.reduce((s,x)=>s+x.db,0)/a.length:0;
      $("frequencyResponseSummary").textContent="เทียบระดับสูงสุดในรอบนี้: เบส "+avg(low).toFixed(1)+" dB • กลาง "+avg(mid).toFixed(1)+" dB • แหลม "+avg(high).toFixed(1)+" dB (เป็นค่าคร่าว ๆ)";
      $("frequencyResponseStatus").textContent="วิเคราะห์ครบแล้ว • กราฟปรับฐานเทียบจุดที่ดังสุดเป็น 0 dB";
      if(applyAuto)$("autoEqStatus").textContent="วิเคราะห์เสร็จแล้ว กำลังใช้ค่าชดเชย AUTO-EQ";
    }catch(err){
      if(run===measurementRunId)$("frequencyResponseStatus").textContent="วิเคราะห์ไม่สำเร็จ: "+(err?.message||"ตรวจสอบไมโครโฟน");
    }finally{if(run===measurementRunId)await releaseMeasurement();}
  }
  async function startThdAnalysis(){
    if(measurementBusy)return;
    measurementBusy=true;const run=++measurementRunId;
    $("frequencyResponseBtn").disabled=true;$("thdAnalyzerBtn").disabled=true;$("stopAdvancedAnalysisBtn").disabled=false;
    $("thdAnalyzerStatus").textContent="กำลังเตรียมไมโครโฟนและโทนทดสอบ…";
    try{
      const {ctx,analyser}=await prepareMeasurement();
      if(run!==measurementRunId)return;
      const osc=ctx.createOscillator(),gain=ctx.createGain();
      osc.type="sine";osc.frequency.value=1000;gain.gain.value=.025;
      osc.connect(gain);gain.connect(ctx.destination);measurementOscillator=osc;measurementGain=gain;osc.start();
      await measurementSleep(1200);
      if(run!==measurementRunId)return;
      const fundamentalDb=readMeasurementDb(analyser,1000);
      let harmonicPower=0;
      const harmonicLevels=[];
      for(let harmonic=2;harmonic<=5;harmonic++){
        const db=readMeasurementDb(analyser,1000*harmonic);
        harmonicLevels.push(db);
        harmonicPower+=Math.pow(10,db/10);
      }
      const fundamentalPower=Math.pow(10,fundamentalDb/10);
      const ratio=Math.sqrt(harmonicPower/Math.max(fundamentalPower,1e-12));
      const percent=ratio*100;
      $("thdPercent").textContent=Number.isFinite(percent)?percent.toFixed(2)+" %":"วัดไม่ได้";
      $("thdFundamental").textContent=fundamentalDb.toFixed(1)+" dBFS";
      $("thdDetail").textContent="ฮาร์มอนิก 2–5: "+harmonicLevels.map((v,i)=>(i+2)+"× "+v.toFixed(1)+" dBFS").join(" • ")+" | ค่าประเมินจากไมค์ อาจรวมเสียงห้องและการประมวลผลของ Android";
      $("thdAnalyzerStatus").textContent="ประเมินเสร็จแล้ว • ไม่ใช่ค่า THD มาตรฐาน";
    }catch(err){
      if(run===measurementRunId)$("thdAnalyzerStatus").textContent="วัดไม่สำเร็จ: "+(err?.message||"ตรวจสอบไมโครโฟน");
    }finally{if(run===measurementRunId)await releaseMeasurement();}
  }

  function setupSpeakerAnalyzerTools(){
    $("startSpeakerAnalyzerBtn")?.addEventListener("click",startSpeakerAnalyzer);
    $("stopSpeakerAnalyzerBtn")?.addEventListener("click",stopSpeakerAnalyzer);
    $("startSweepBtn")?.addEventListener("click",startFrequencySweep);
    $("testLeftBtn")?.addEventListener("click",()=>startStereoTest("left"));
    $("testRightBtn")?.addEventListener("click",()=>startStereoTest("right"));
    $("stopAnalyzerToneBtn")?.addEventListener("click",stopAnalyzerTones);
    $("frequencyResponseBtn")?.addEventListener("click",startFrequencyResponseAnalysis);
    $("autoEqBtn")?.addEventListener("click",applyAutomaticEq);
    $("thdAnalyzerBtn")?.addEventListener("click",startThdAnalysis);
    $("stopAdvancedAnalysisBtn")?.addEventListener("click",stopAdvancedMeasurement);
    document.addEventListener("visibilitychange",()=>{if(document.hidden){stopSpeakerAnalyzer();stopAnalyzerTones();stopAdvancedMeasurement();}});
  }


  // App-wide language layer. Original Thai text remains the translation key,
  // so changing languages never changes DSP/audio state or stored EQ values.
  const APP_LANG_KEY = "thanadon-app-language";
  const APP_I18N = {
    languageTitle:["ภาษาแอป","App language","应用语言","アプリの言語","앱 언어"],
    languageHint:["เลือกภาษาที่ต้องการใช้ในทุกหน้าของแอป","Choose the language used throughout the app","选择整个应用使用的语言","アプリ全体で使用する言語を選択","앱 전체에서 사용할 언어 선택"],
    "ธีมและตั้งค่า":["ธีมและตั้งค่า","Themes & Settings","主题与设置","テーマと設定","테마 및 설정"],
    "EQ หลัก":["EQ หลัก","Main EQ","主均衡器","メインEQ","메인 EQ"],
    "เครื่องมือเสียง":["เครื่องมือเสียง","Audio Tools","音频工具","オーディオツール","오디오 도구"],
    "ปัดซ้ายหรือขวาเพื่อเปลี่ยนหน้า":["ปัดซ้ายหรือขวาเพื่อเปลี่ยนหน้า","Swipe left or right to change pages","左右滑动切换页面","左右にスワイプしてページを切り替え","좌우로 스와이프하여 페이지 전환"],
    "โหมดแบนด์ความถี่":["โหมดแบนด์ความถี่","Frequency band mode","频段模式","周波数バンドモード","주파수 밴드 모드"],
    "พรีเซ็ตแนวเพลง (13 แนว)":["พรีเซ็ตแนวเพลง (13 แนว)","Music presets (13 styles)","音乐预设（13种风格）","音楽プリセット（13種類）","음악 프리셋 (13가지)"],
    "บันทึกค่ากำหนดเอง":["บันทึกค่ากำหนดเอง","Save custom settings","保存自定义设置","カスタム設定を保存","사용자 설정 저장"],
    "รีเซ็ตทุกแบนด์ (0 dB)":["รีเซ็ตทุกแบนด์ (0 dB)","Reset all bands (0 dB)","重置所有频段（0 dB）","全バンドをリセット（0 dB）","모든 밴드 초기화 (0 dB)"],
    "ปรับ EQ ตามย่านความถี่":["ปรับ EQ ตามย่านความถี่","Adjust EQ by frequency band","按频段调整均衡器","周波数帯域ごとにEQを調整","주파수 대역별 EQ 조정"],
    "คลื่นเสียงเพลงแบบเรียลไทม์":["คลื่นเสียงเพลงแบบเรียลไทม์","Real-time music spectrum","实时音乐频谱","リアルタイム音楽スペクトラム","실시간 음악 스펙트럼"],
    "ตามทุกย่านเสียง":["ตามทุกย่านเสียง","All frequency bands","所有频段","全周波数帯域","모든 주파수 대역"],
    "เบสเท่านั้น":["เบสเท่านั้น","Bass only","仅低音","低音のみ","저음만"],
    "ซ่อนคลื่นเสียง":["ซ่อนคลื่นเสียง","Hide spectrum","隐藏频谱","スペクトラムを非表示","스펙트럼 숨기기"],
    "ความไวคลื่นเสียง":["ความไวคลื่นเสียง","Spectrum sensitivity","频谱灵敏度","スペクトラム感度","스펙트럼 감도"],
    "เริ่มจับเสียงภายใน":["เริ่มจับเสียงภายใน","Start internal audio capture","开始内部音频捕获","内部音声キャプチャを開始","내부 오디오 캡처 시작"],
    "หยุดจับเสียงภายใน":["หยุดจับเสียงภายใน","Stop internal audio capture","停止内部音频捕获","内部音声キャプチャを停止","내부 오디오 캡처 중지"],
    "ตรวจสอบลำโพงมือถือ, Bluetooth และอุปกรณ์ภายนอก":["ตรวจสอบลำโพงมือถือ, Bluetooth และอุปกรณ์ภายนอก","Check phone speakers, Bluetooth and external devices","检查手机扬声器、蓝牙和外部设备","スマートフォンのスピーカー、Bluetooth、外部機器を確認","휴대폰 스피커, Bluetooth 및 외부 장치 확인"],
    "เปิดไมโครโฟน":["เปิดไมโครโฟน","Enable microphone","启用麦克风","マイクをオン","마이크 켜기"],
    "ปิดไมโครโฟน":["ปิดไมโครโฟน","Disable microphone","关闭麦克风","マイクをオフ","마이크 끄기"],
    "ปิดอยู่":["ปิดอยู่","Off","已关闭","オフ","꺼짐"],
    "รีเซ็ต Peak":["รีเซ็ต Peak","Reset peak","重置峰值","ピークをリセット","피크 초기화"],
    "ระดับ Peak":["ระดับ Peak","Peak level","峰值电平","ピークレベル","피크 레벨"],
    "เพิ่มเสียงเบส (Bass Boost)":["เพิ่มเสียงเบส (Bass Boost)","Bass boost","低音增强","低音ブースト","저음 부스트"],
    "เพิ่มเสียงกลาง (Mid Boost)":["เพิ่มเสียงกลาง (Mid Boost)","Mid boost","中音增强","ミッドブースト","중음 부스트"],
    "เพิ่มเสียงแหลม (Treble Boost)":["เพิ่มเสียงแหลม (Treble Boost)","Treble boost","高音增强","高音ブースト","고음 부스트"],
    "พรีแอมป์ (Preamp)":["พรีแอมป์ (Preamp)","Preamp","前置放大","プリアンプ","프리앰프"],
    "เกนหลัก (Master Gain)":["เกนหลัก (Master Gain)","Master gain","主增益","マスターゲイン","마스터 게인"],
    "สมดุลเสียงซ้าย - ขวา (L / R Balance)":["สมดุลเสียงซ้าย - ขวา (L / R Balance)","Left / right balance","左右声道平衡","左右バランス","좌우 밸런스"],
    "สถานะการปรับเสียง (Live Adjustment Status)":["สถานะการปรับเสียง (Live Adjustment Status)","Live adjustment status","实时调节状态","リアルタイム調整ステータス","실시간 조정 상태"],
    "กดเพื่อแสดงสถานะ":["กดเพื่อแสดงสถานะ","Tap to show status","点击显示状态","タップして状態を表示","눌러서 상태 보기"],
    "ค่าความถี่ EQ ทุกย่าน":["ค่าความถี่ EQ ทุกย่าน","EQ frequency values","各频段 EQ 频率值","全EQ周波数の値","전체 EQ 주파수 값"],
    "ค่าปรับเสียงอื่น ๆ":["ค่าปรับเสียงอื่น ๆ","Other audio settings","其他音频设置","その他のオーディオ設定","기타 오디오 설정"],
    "เริ่มเสียงทดสอบ (60 Hz)":["เริ่มเสียงทดสอบ (60 Hz)","Start test tone (60 Hz)","开始测试音（60 Hz）","テスト音を開始（60 Hz）","테스트 톤 시작 (60 Hz)"],
    "หยุดเสียงทดสอบ":["หยุดเสียงทดสอบ","Stop test tone","停止测试音","テスト音を停止","테스트 톤 중지"],
    "เริ่มวิเคราะห์ด้วยไมค์":["เริ่มวิเคราะห์ด้วยไมค์","Start microphone analysis","开始麦克风分析","マイク分析を開始","마이크 분석 시작"],
    "หยุดวิเคราะห์":["หยุดวิเคราะห์","Stop analysis","停止分析","分析を停止","분석 중지"],
    "ทดสอบซ้าย":["ทดสอบซ้าย","Test left","测试左声道","左チャンネルをテスト","왼쪽 테스트"],
    "ทดสอบขวา":["ทดสอบขวา","Test right","测试右声道","右チャンネルをテスト","오른쪽 테스트"],
    "หยุดเสียง":["หยุดเสียง","Stop sound","停止声音","音声を停止","소리 중지"],
    "เริ่มวิเคราะห์ Frequency Response":["เริ่มวิเคราะห์ Frequency Response","Start frequency response analysis","开始频率响应分析","周波数特性分析を開始","주파수 응답 분석 시작"],
    "เริ่มวัด THD โดยประมาณ":["เริ่มวัด THD โดยประมาณ","Start estimated THD measurement","开始估算 THD 测量","THD推定測定を開始","THD 추정 측정 시작"],
    "หยุดการวิเคราะห์":["หยุดการวิเคราะห์","Stop analysis","停止分析","分析を停止","분석 중지"],
    "เลือกสีธีม":["เลือกสีธีม","Choose theme color","选择主题颜色","テーマカラーを選択","테마 색상 선택"],
    "มืด":["มืด","Dark","深色","ダーク","다크"],
    "สว่าง":["สว่าง","Light","浅色","ライト","라이트"],
    "ปกติ":["ปกติ","Normal","标准","通常","일반"],
    "กระจกใส":["กระจกใส","Glass","玻璃","ガラス","글래스"],
    "แสดงสีธีม":["แสดงสีธีม","Show themes","显示主题","テーマを表示","테마 표시"],
    "ซ่อนสีธีม":["ซ่อนสีธีม","Hide themes","隐藏主题","テーマを非表示","테마 숨기기"],
    "โหมดสีพิเศษ • ไฟวิ่งตามจังหวะเพลง":["โหมดสีพิเศษ • ไฟวิ่งตามจังหวะเพลง","Special lighting • Music-reactive effects","特殊灯光 • 随音乐律动","特殊ライト • 音楽連動エフェクト","특수 조명 • 음악 반응 효과"],
    "แสงตอบสนองตามเสียงเพลงแบบเรียลไทม์":["แสงตอบสนองตามเสียงเพลงแบบเรียลไทม์","Lights react to music in real time","灯光实时响应音乐","音楽にリアルタイムで反応するライト","음악에 실시간으로 반응하는 조명"],
    "ปิดไฟ":["ปิดไฟ","Lights off","关闭灯光","ライトをオフ","조명 끄기"],
    "จับเสียงภายใน":["จับเสียงภายใน","Capture internal audio","捕获内部音频","内部音声をキャプチャ","내부 오디오 캡처"],
    "หยุดจับเสียง":["หยุดจับเสียง","Stop capture","停止捕获","キャプチャを停止","캡처 중지"],
    "ขนาด / ความหนาของไฟ":["ขนาด / ความหนาของไฟ","Light size / thickness","灯光大小 / 粗细","ライトのサイズ / 太さ","조명 크기 / 두께"],
    "ความเร็วไฟวิ่ง":["ความเร็วไฟวิ่ง","Light speed","灯光速度","ライト速度","조명 속도"],
    "ความแรงไฟกระพริบ":["ความแรงไฟกระพริบ","Flash intensity","闪光强度","フラッシュ強度","플래시 강도"],
    "ความถี่การกระพริบ":["ความถี่การกระพริบ","Flash frequency","闪烁频率","点滅周波数","깜박임 주파수"],
    "ผู้พัฒนา / ผู้ดูแลระบบ (Admin)":["ผู้พัฒนา / ผู้ดูแลระบบ (Admin)","Developer / Admin","开发者 / 管理员","開発者 / 管理者","개발자 / 관리자"],
    "ช่องทางติดต่อและติดตาม":["ช่องทางติดต่อและติดตาม","Contact and follow","联系与关注","連絡先・フォロー","연락 및 팔로우"],
    "เปิด Instagram ผู้ดูแลระบบ":["เปิด Instagram ผู้ดูแลระบบ","Open admin Instagram","打开管理员 Instagram","管理者のInstagramを開く","관리자 Instagram 열기"],
    "เพิ่มเพื่อนผ่าน LINE":["เพิ่มเพื่อนผ่าน LINE","Add on LINE","通过 LINE 添加好友","LINEで友だち追加","LINE 친구 추가"],
    "เปิด Facebook ผู้ดูแลระบบ":["เปิด Facebook ผู้ดูแลระบบ","Open admin Facebook","打开管理员 Facebook","管理者のFacebookを開く","관리자 Facebook 열기"],
"ศิลปิน: ":["ศิลปิน: ","Artist: ","艺术家：","アーティスト: ","아티스트: "],
"อัลบั้ม: ":["อัลบั้ม: ","Album: ","专辑：","アルバム: ","앨범: "],
"แอป: ":["แอป: ","App: ","应用：","アプリ: ","앱: "],
"Package: ":["Package: ","Package: ","软件包：","パッケージ: ","패키지: "],
"ไม่มีข้อมูล":["ไม่มีข้อมูล","No information","无信息","情報なし","정보 없음"],
"พบสื่อในเครื่อง":["พบสื่อในเครื่อง","Media found on device","检测到设备媒体","デバイス内にメディアがあります","기기에서 미디어를 찾았습니다"],
"กำลังเล่นสื่ออยู่":["กำลังเล่นสื่ออยู่","Media is playing","正在播放媒体","メディアを再生中","미디어 재생 중"],
"กำลังเล่นสื่อ":["กำลังเล่นสื่อ","Now playing","正在播放","再生中","미디어 재생 중"],
"ยังไม่มีเพลงหรือคลิปที่กำลังเล่น":["ยังไม่มีเพลงหรือคลิปที่กำลังเล่น","No song or video is playing","当前没有正在播放的歌曲或视频","再生中の曲や動画はありません","재생 중인 음악이나 동영상이 없습니다"],
"รอ Media Session":["รอ Media Session","Waiting for media session","等待媒体会话","メディアセッション待機中","미디어 세션 대기 중"],
"กำลังรอข้อมูลจาก Android":["กำลังรอข้อมูลจาก Android","Waiting for data from Android","正在等待 Android 数据","Androidからのデータを待機中","Android 데이터 대기 중"],
"อ่านข้อมูล Media Session ไม่สำเร็จ":["อ่านข้อมูล Media Session ไม่สำเร็จ","Could not read media session data","无法读取媒体会话数据","メディアセッション情報を読み取れません","미디어 세션 정보를 읽을 수 없습니다"],
"ต้องอนุญาตก่อนใช้งาน":["ต้องอนุญาตก่อนใช้งาน","Permission required","需要授权后才能使用","使用するには許可が必要です","사용하려면 권한이 필요합니다"],
"เปิดสิทธิ์การเข้าถึงการแจ้งเตือนของ No12":["เปิดสิทธิ์การเข้าถึงการแจ้งเตือนของ No12","Enable notification access for No12","开启 No12 的通知访问权限","No12の通知アクセスを有効にしてください","No12 알림 접근 권한을 허용하세요"],
"ระดับแบตเตอรี่ที่อุปกรณ์รายงานจริง":["ระดับแบตเตอรี่ที่อุปกรณ์รายงานจริง","Battery level reported by the device","设备报告的电池电量","デバイスが報告したバッテリー残量","기기가 보고한 배터리 잔량"],
"ไม่สามารถยืนยันระดับแบตเตอรี่ได้":["ไม่สามารถยืนยันระดับแบตเตอรี่ได้","Battery level cannot be verified","无法确认电池电量","バッテリー残量を確認できません","배터리 잔량을 확인할 수 없습니다"],
"สถานะการเชื่อมต่อ: ":["สถานะการเชื่อมต่อ: ","Connection status: ","连接状态：","接続状態: ","연결 상태: "],
"เชื่อมต่ออยู่":["เชื่อมต่ออยู่","Connected","已连接","接続中","연결됨"],
"ไม่ได้เชื่อมต่อ":["ไม่ได้เชื่อมต่อ","Disconnected","未连接","未接続","연결되지 않음"],
"ประเภท: ":["ประเภท: ","Type: ","类型：","種類: ","유형: "],
"แหล่งข้อมูลแบตเตอรี่: ":["แหล่งข้อมูลแบตเตอรี่: ","Battery source: ","电池数据来源：","バッテリー情報源: ","배터리 정보 출처: "],
"แรงดันไฟฟ้า: ไม่มีข้อมูลจากอุปกรณ์":["แรงดันไฟฟ้า: ไม่มีข้อมูลจากอุปกรณ์","Voltage: Not provided by device","电压：设备未提供","電圧: デバイスから情報なし","전압: 기기에서 제공되지 않음"],
"อุณหภูมิแบตเตอรี่: ไม่มีข้อมูลจากอุปกรณ์":["อุณหภูมิแบตเตอรี่: ไม่มีข้อมูลจากอุปกรณ์","Battery temperature: Not provided by device","电池温度：设备未提供","バッテリー温度: デバイスから情報なし","배터리 온도: 기기에서 제공되지 않음"],
"สถานะชาร์จ: ไม่มีข้อมูลจากอุปกรณ์":["สถานะชาร์จ: ไม่มีข้อมูลจากอุปกรณ์","Charging status: Not provided by device","充电状态：设备未提供","充電状態: デバイスから情報なし","충전 상태: 기기에서 제공되지 않음"],
"สุขภาพแบตเตอรี่: ไม่มีข้อมูลจากอุปกรณ์":["สุขภาพแบตเตอรี่: ไม่มีข้อมูลจากอุปกรณ์","Battery health: Not provided by device","电池健康：设备未提供","バッテリーの状態: デバイスから情報なし","배터리 상태: 기기에서 제공되지 않음"],
"หน้า 1 จาก 3 • EQ หลัก • ปัดเพื่อเปลี่ยนหน้า":["หน้า 1 จาก 3 • EQ หลัก • ปัดเพื่อเปลี่ยนหน้า","Page 1 of 3 • Main EQ • Swipe to change pages","第 1 页，共 3 页 • 主均衡器 • 滑动切换页面","3ページ中1ページ • メインEQ • スワイプしてページを切り替え","3페이지 중 1페이지 • 메인 EQ • 스와이프하여 페이지 전환"],
"หน้า 2 จาก 3 • เครื่องมือเสียง • ปัดเพื่อเปลี่ยนหน้า":["หน้า 2 จาก 3 • เครื่องมือเสียง • ปัดเพื่อเปลี่ยนหน้า","Page 2 of 3 • Audio Tools • Swipe to change pages","第 2 页，共 3 页 • 音频工具 • 滑动切换页面","3ページ中2ページ • オーディオツール • スワイプしてページを切り替え","3페이지 중 2페이지 • 오디오 도구 • 스와이프하여 페이지 전환"],
"หน้า 3 จาก 3 • ธีมและตั้งค่า • ปัดเพื่อเปลี่ยนหน้า":["หน้า 3 จาก 3 • ธีมและตั้งค่า • ปัดเพื่อเปลี่ยนหน้า","Page 3 of 3 • Themes & Settings • Swipe to change pages","第 3 页，共 3 页 • 主题与设置 • 滑动切换页面","3ページ中3ページ • テーマと設定 • スワイプしてページを切り替え","3페이지 중 3페이지 • 테마 및 설정 • 스와이프하여 페이지 전환"]
  };
  Object.assign(APP_I18N, {"Thanadon DSP • EQ ใช้กับเสียงทดสอบภายในแอป":["Thanadon DSP • EQ for in-app test audio","Thanadon DSP • 应用内测试音频均衡器","Thanadon DSP • アプリ内テスト音声用EQ","Thanadon DSP • 앱 내 테스트 오디오 EQ"],"ปิดใช้งาน EQ":["Disable EQ","禁用 EQ","EQを無効化","EQ 비활성화"],"NOW PLAYING • กำลังเล่น":["NOW PLAYING • Playing","正在播放 • 播放中","再生中 • NOW PLAYING","NOW PLAYING • 재생 중"],"รอข้อมูลเพลงจาก Android":["Waiting for music info from Android","等待 Android 音乐信息","Androidから曲情報を待機中","Android 음악 정보 대기 중"],"พร้อมใช้งาน":["Ready","就绪","準備完了","준비 완료"],"ยังไม่มีข้อมูลเพลง":["No music information yet","暂无音乐信息","曲情報はまだありません","아직 음악 정보가 없습니다"],"ศิลปิน: —":["Artist: —","艺术家：—","アーティスト：—","아티스트: —"],"อัลบั้ม: —":["Album: —","专辑：—","アルバム：—","앨범: —"],"แอป: —":["App: —","应用：—","アプリ：—","앱: —"],"แสดงข้อมูลเพลง":["Show music information","显示歌曲信息","曲情報を表示","음악 정보 표시"],"อนุญาตอ่านข้อมูลเพลง":["Allow music access","允许读取音乐信息","曲情報へのアクセスを許可","음악 정보 접근 허용"],"พรีเซ็ตปัจจุบัน: Flat":["Current preset: Flat","当前预设：Flat","現在のプリセット：Flat","현재 프리셋: Flat"],"AUTO-EQ • ปรับ EQ อัตโนมัติให้สมดุลที่สุด":["AUTO-EQ • Automatically balance the EQ","AUTO-EQ • 自动平衡均衡器","AUTO-EQ • EQを自動で最適化","AUTO-EQ • EQ 자동 균형 조정"],"ปรับกราฟ EQ 31 แบนด์อัตโนมัติ โดยไม่ต้องใช้ไมโครโฟน":["Automatically adjust the 31-band EQ without a microphone","无需麦克风即可自动调整 31 段 EQ","マイク不要で31バンドEQを自動調整","마이크 없이 31밴드 EQ 자동 조정"],"ปรับระดับเสียงแต่ละย่านได้โดยตรง":["Adjust each frequency band directly","直接调整各频段音量","各周波数帯域を直接調整","각 주파수 대역을 직접 조정"],"ปรับ Frequency แบบ Log, Q และ Gain แยก 4 แบนด์ พร้อมกราฟ RBJ":["Adjust logarithmic frequency, Q and gain for 4 bands with an RBJ graph","使用对数频率、Q 值和增益分别调整 4 个频段，并显示 RBJ 曲线","対数周波数、Q、ゲインを4バンド別に調整しRBJグラフを表示","로그 주파수, Q, 게인을 4개 밴드별로 조정하고 RBJ 그래프 표시"],"เปิดใช้งาน":["Enable","启用","有効にする","활성화"],"รีเซ็ตแบนด์นี้":["Reset this band","重置此频段","このバンドをリセット","이 밴드 초기화"],"ยังไม่ได้เริ่มจับเสียง":["Audio capture has not started","尚未开始音频捕获","音声キャプチャはまだ開始されていません","오디오 캡처가 아직 시작되지 않았습니다"],"กำลังตรวจสอบอุปกรณ์เสียง…":["Checking audio devices…","正在检查音频设备…","オーディオ機器を確認中…","오디오 장치 확인 중…"],"MIC LEVEL • ปรับเสียงไมโครโฟน":["MIC LEVEL • Microphone level","麦克风音量 • MIC LEVEL","MIC LEVEL • マイク音量","MIC LEVEL • 마이크 레벨"],"BLUETOOTH BATTERY • แบตเตอรี่อุปกรณ์":["BLUETOOTH BATTERY • Device battery","蓝牙电池 • 设备电量","BLUETOOTH BATTERY • デバイスのバッテリー","BLUETOOTH BATTERY • 장치 배터리"],"กำลังตรวจสอบอุปกรณ์ Bluetooth…":["Checking Bluetooth device…","正在检查蓝牙设备…","Bluetooth機器を確認中…","Bluetooth 장치 확인 중…"],"ตรวจแบตเตอรี่อีกครั้ง":["Check battery again","重新检查电量","バッテリーを再確認","배터리 다시 확인"],"ตัววัดระดับสัญญาณเสียงทดสอบ (Test Signal Meter)":["Test signal level meter","测试信号电平表","テスト信号レベルメーター","테스트 신호 레벨 미터"],"สถานะสัญญาณ: ปกติ (ไม่เกิน 0 dBFS)":["Signal status: Normal (at or below 0 dBFS)","信号状态：正常（不超过 0 dBFS）","信号状態：正常（0 dBFS以下）","신호 상태: 정상 (0 dBFS 이하)"],"เพิ่มเสียงหลัก 3 ย่าน":["3-band tone controls","三段音调控制","3バンドトーンコントロール","3밴드 톤 컨트롤"],"เบสแน่นและมีแรงปะทะ • จำกัดการเร่งเพื่อช่วยลดเสียงบวม":["Firm, punchy bass • Boost is limited to reduce boominess","紧实有力的低音 • 限制增强以减少浑浊","力強く締まった低音 • ブーミーさを抑えるためブーストを制限","단단하고 타격감 있는 저음 • 부밍을 줄이기 위해 부스트 제한"],"โหมดเบสแยก (Bass Character)":["Bass character mode","低音特性模式","ベースキャラクターモード","베이스 특성 모드"],"ปิดโหมดเบส":["Turn bass mode off","关闭低音模式","ベースモードをオフ","베이스 모드 끄기"],"เบสลึก":["Deep bass","深沉低音","ディープベース","깊은 저음"],"เบสนิ่ม":["Soft bass","柔和低音","ソフトベース","부드러운 저음"],"ซับนุ่มลึก (20–120 Hz)":["Soft deep sub (20–120 Hz)","柔和深沉超低音（20–120 Hz）","柔らかく深いサブベース（20～120 Hz）","부드럽고 깊은 서브베이스 (20~120 Hz)"],"ความเข้มของเบส":["Bass intensity","低音强度","ベースの強さ","베이스 강도"],"เน้นแรงปะทะและย่านต่ำลึก ประมาณ 20–100 Hz":["Emphasizes impact and deep lows around 20–100 Hz","突出冲击感和约 20–100 Hz 的深低音","約20～100 Hzの深い低音とアタック感を強調","약 20~100Hz의 깊은 저음과 타격감 강조"],"เน้นเบสกลมมนช่วง 60–160 Hz ลดเสียงทุ้มลึกที่ขุ่น":["Rounded bass around 60–160 Hz with less muddy sub-bass","突出 60–160 Hz 圆润低音，减少浑浊的超低音","60～160 Hzの丸みのある低音を強調し濁る超低音を抑制","60~160Hz의 둥근 저음을 강조하고 탁한 초저음을 줄임"],"เลือกโหมดเพื่อปรับคาแรกเตอร์เบสแยกจาก EQ หลัก":["Choose a mode to shape bass independently of the main EQ","选择模式以独立于主 EQ 调整低音特性","メインEQとは別にベース特性を調整するモードを選択","메인 EQ와 별도로 베이스 특성을 조정할 모드 선택"],"เน้นความชัดของเสียงร้องและเครื่องดนตรี โดยไม่ดันเสียงกลางเกินไป":["Enhances vocal and instrument clarity without overboosting the mids","增强人声和乐器清晰度，避免中频过度提升","中音域を過度に強調せずボーカルと楽器の明瞭さを向上","중음을 과도하게 올리지 않고 보컬과 악기의 선명도 향상"],"เพิ่มรายละเอียดปลายเสียงอย่างนุ่มนวล ลดโอกาสเสียงแหลมบาดหู":["Adds gentle high-end detail while reducing harshness","柔和地增加高频细节，降低刺耳感","耳障りを抑えながら高音の細部を自然に追加","거슬림을 줄이면서 고음 디테일을 부드럽게 추가"],"พรีแอมป์ มาสเตอร์ สมดุลเสียง และระดับเสียง":["Preamp, master, balance and volume","前级、主音量、声道平衡和音量","プリアンプ、マスター、バランス、音量","프리앰프, 마스터, 밸런스 및 음량"],"เพิ่มเสียง Master (Master Boost + Limiter)":["Master boost + limiter","主音量增强 + 限幅器","マスターブースト + リミッター","마스터 부스트 + 리미터"],"กลาง (0%)":["Center (0%)","居中（0%）","中央（0%）","중앙 (0%)"],"เพิ่มเลเยอร์เสียงต่ำ (Low-pass Blend)":["Add low-frequency layer (Low-pass Blend)","添加低频层（低通混合）","低音レイヤーを追加（ローパスブレンド）","저음 레이어 추가 (로우패스 블렌드)"],"ปรับเสียงต่ำของสัญญาณทดสอบภายในแอป ไม่ใช่เอาต์พุตซับแยก":["Adjusts low frequencies of the in-app test signal, not a separate subwoofer output","调整应用内测试信号的低频，而非独立低音炮输出","アプリ内テスト信号の低音を調整します。独立サブウーファー出力ではありません","별도 서브우퍼 출력이 아닌 앱 내 테스트 신호의 저음을 조정합니다."],"กดเพื่อแสดงสถานะ":["Tap to show status","点击显示状态","タップして状態を表示","눌러서 상태 보기"],"แสดงค่าที่ตั้งไว้ในแอป ไม่ใช่หลักฐานว่า EQ กำลังปรับเสียงจากแอปอื่น":["Shows settings in this app; it does not confirm EQ processing of audio from other apps","显示此应用中的设置，不代表正在处理其他应用的音频","このアプリ内の設定を表示します。他アプリの音声にEQが適用されている証拠ではありません","이 앱의 설정을 표시하며 다른 앱의 오디오에 EQ가 적용된다는 의미는 아닙니다."],"ทดสอบสัญญาณ &amp; วัดคลิปปิงในตัว:":["Signal test & built-in clipping meter:","信号测试和内置削波计：","信号テストと内蔵クリッピングメーター：","신호 테스트 및 내장 클리핑 미터:"],"อัปเดตสถานะแอปที่เล่น":["Refresh playing app status","刷新正在播放的应用状态","再生中アプリの状態を更新","재생 중인 앱 상태 새로고침"],"เครื่องมือวิเคราะห์เสียงจากไมโครโฟนมือถือ":["Phone microphone audio analyzer","手机麦克风音频分析工具","スマートフォンのマイク音声アナライザー","휴대폰 마이크 오디오 분석기"],"ปิดไมโครโฟนวิเคราะห์อยู่":["Analysis microphone is off","分析麦克风已关闭","解析用マイクはオフです","분석 마이크가 꺼져 있습니다"],"สร้างเสียงทดสอบส่งออกไปยังอุปกรณ์ที่เชื่อมต่อ":["Generate test tones for the connected output device","为已连接的输出设备生成测试音","接続された出力機器にテスト音を生成","연결된 출력 장치로 테스트 톤 생성"],"พร้อมทดสอบ • แนะนำเริ่มระดับเสียงต่ำ":["Ready to test • Start at a low volume","准备测试 • 建议从低音量开始","テスト準備完了 • 小さい音量から開始してください","테스트 준비 완료 • 낮은 음량부터 시작하세요"],"วัดจากเสียงที่ไมโครโฟนรับได้":["Measure sound received by the microphone","测量麦克风接收到的声音","マイクが受信した音を測定","마이크에 입력된 소리 측정"],"พร้อมวิเคราะห์ • ลดเสียงก่อนเริ่ม":["Ready to analyze • Lower volume first","准备分析 • 开始前请降低音量","解析準備完了 • 開始前に音量を下げてください","분석 준비 완료 • 시작 전 음량을 낮추세요"],"ยังไม่มีผลการวิเคราะห์":["No analysis results yet","暂无分析结果","解析結果はまだありません","아직 분석 결과가 없습니다"],"2. THD Analyzer • ประเมินความเพี้ยน":["2. THD Analyzer • Distortion estimate","2. THD 分析器 • 失真估算","2. THDアナライザー • 歪み推定","2. THD 분석기 • 왜곡 추정"],"พร้อมวัด • ลดเสียงก่อนเริ่ม":["Ready to measure • Lower volume first","准备测量 • 开始前请降低音量","測定準備完了 • 開始前に音量を下げてください","측정 준비 완료 • 시작 전 음량을 낮추세요"],"ธีม: ":["Theme: ","主题：","テーマ：","테마: "],"รูปแบบสลับสีอัตโนมัติ (4 แบบ)":["Automatic color modes (4 styles)","自动切换颜色模式（4种）","自動カラーモード（4種類）","자동 색상 모드 (4가지)"],"เลือกแบบสลับสีได้ หรือเลือกสีคงที่จากชุด 12 สีด้านล่าง":["Choose an automatic color mode or select one of the 12 fixed colors below","选择自动切换模式，或从下方 12 种颜色中选择固定颜色","自動切替モード、または下の12色から固定色を選択","자동 색상 모드를 선택하거나 아래 12가지 색상 중 고정 색상 선택"],"เลือกสีไฟกระพริบ (12 สี)":["Choose flash color (12 colors)","选择闪光颜色（12种）","フラッシュカラーを選択（12色）","플래시 색상 선택 (12가지)"],"กดจับเสียงภายในเพื่อให้ไฟตอบสนองตามจังหวะเพลง":["Start internal audio capture to make the lights react to music","开始内部音频捕获，让灯光随音乐变化","内部音声キャプチャを開始してライトを音楽に連動させます","내부 오디오 캡처를 시작해 조명이 음악에 반응하도록 합니다"],"ปรับความเร็วและจังหวะกระพริบได้เอง • ค่ากระพริบ 0% คือปิดไฟกระพริบ":["Adjust speed and flash timing • 0% flash intensity disables flashing","可调整速度和闪烁节奏 • 闪烁强度为 0% 时关闭闪烁","速度と点滅タイミングを調整できます • 点滅強度0%で点滅をオフ","속도와 점멸 타이밍 조절 가능 • 점멸 강도 0%는 점멸 끄기"],"สเปกตรัมเสียง":["Audio spectrum","音频频谱","オーディオスペクトラム","오디오 스펙트럼"]});
  Object.assign(APP_I18N, {"ลากจุดบนกราฟเพื่อปรับ Frequency และ Gain ได้โดยตรง • Android Global DSP จะสุ่มเส้นโค้ง RBJ ลง EQ 31 จุดของเครื่อง":["Drag graph points to adjust frequency and gain • Android Global DSP maps the RBJ curve to 31 EQ points","拖动图表上的点可直接调整频率和增益 • Android Global DSP 会将 RBJ 曲线映射到设备的 31 个 EQ 点","グラフ上の点をドラッグして周波数とゲインを調整 • Android Global DSPがRBJカーブを端末の31ポイントEQに反映","그래프 점을 드래그해 주파수와 게인을 조정 • Android Global DSP가 RBJ 곡선을 기기의 31개 EQ 지점에 적용"],"วิเคราะห์เสียงดิจิทัลจากแอปที่อนุญาตให้แชร์เสียงภายในเครื่อง":["Analyze digital audio from apps that allow internal audio sharing","分析允许内部音频共享的应用中的数字音频","内部音声共有を許可したアプリのデジタル音声を解析","내부 오디오 공유를 허용한 앱의 디지털 오디오 분석"],"โหมดไฟ EQ":["EQ lighting mode","EQ 灯光模式","EQライトモード","EQ 조명 모드"],"กดเริ่มจับเสียงเพื่ออนุญาตสิทธิ์เสียงครั้งแรก • อ่านสเปกตรัมจาก Output Mix โดยไม่เลือกแอปและไม่แชร์หน้าจอ":["Tap Start audio capture to grant audio permission the first time • Reads the Output Mix spectrum without selecting an app or sharing the screen","首次使用请点击开始音频捕获并授予权限 • 直接读取输出混音频谱，无需选择应用或共享屏幕","初回は音声キャプチャを開始して権限を許可してください • アプリ選択や画面共有なしでOutput Mixのスペクトラムを読み取ります","처음에는 오디오 캡처 시작을 눌러 권한을 허용하세요 • 앱 선택이나 화면 공유 없이 Output Mix 스펙트럼을 읽습니다"],"จะแสดงเปอร์เซ็นต์เมื่ออุปกรณ์รองรับและอนุญาตให้อ่านข้อมูล":["Percentage appears when the device supports reporting and grants access","设备支持并允许读取时才会显示百分比","機器が対応し読み取りを許可した場合にパーセンテージを表示","장치가 지원하고 읽기를 허용하면 백분율 표시"],"สถานะการเชื่อมต่อ: กำลังตรวจสอบ":["Connection status: Checking","连接状态：正在检查","接続状態：確認中","연결 상태: 확인 중"],"แหล่งข้อมูลแบตเตอรี่: กำลังตรวจสอบ":["Battery source: Checking","电池数据来源：正在检查","バッテリー情報源：確認中","배터리 정보 출처: 확인 중"],"แรงดันไฟฟ้า / อุณหภูมิ / สุขภาพแบตเตอรี่: รอข้อมูลจากอุปกรณ์":["Voltage / temperature / battery health: Waiting for device data","电压 / 温度 / 电池健康：等待设备数据","電圧 / 温度 / バッテリー状態：デバイス情報を待機中","전압 / 온도 / 배터리 상태: 장치 데이터 대기 중"],"ตัวอย่างใกล้เต็มสเกล (%)":["Near-full-scale sample (%)","接近满量程的采样值（%）","フルスケールに近いサンプル（%）","풀 스케일 근접 샘플 (%)"],"Peak สูงสุด":["Maximum peak","最大峰值","最大ピーク","최대 피크"],"มิเตอร์นี้วัดได้เฉพาะเสียงทดสอบที่สร้างภายในหน้าแอป ไม่สามารถอ่านเสียงจาก YouTube, Spotify หรือแอปอื่นได้":["This meter measures only test audio generated in this app. It cannot read audio from YouTube, Spotify or other apps.","此电平表仅测量本应用生成的测试音频，无法读取 YouTube、Spotify 或其他应用的声音。","このメーターはアプリ内で生成したテスト音声のみ測定します。YouTube、Spotifyなど他アプリの音声は読み取れません。","이 미터는 앱 내에서 생성된 테스트 오디오만 측정합니다. YouTube, Spotify 등 다른 앱의 오디오는 읽을 수 없습니다."],"เปิดไมโครโฟนแล้ววางมือถือห่างลำโพงประมาณ 30–50 ซม. ค่าที่แสดงเป็น dBFS จากไมค์ ไม่ใช่ dB SPL มาตรฐาน และขึ้นกับไมค์/ระยะ/ห้อง":["Enable the microphone and place the phone 30–50 cm from the speaker. Values are microphone dBFS, not calibrated dB SPL, and depend on the mic, distance and room.","开启麦克风并将手机放在距离扬声器约 30–50 厘米处。显示值为麦克风 dBFS，并非标准校准 dB SPL，且受麦克风、距离和房间影响。","マイクをオンにし、スピーカーから約30～50 cm離してスマートフォンを置いてください。表示値はマイクのdBFSで、標準校正されたdB SPLではなく、マイク・距離・部屋に依存します。","마이크를 켜고 스피커에서 약 30~50cm 떨어진 곳에 휴대폰을 놓으세요. 표시값은 마이크 dBFS이며 표준 보정 dB SPL이 아니고 마이크, 거리, 공간에 따라 달라집니다."],"ลดระดับเสียงก่อนเริ่มทุกครั้ง • Sweep ใช้เสียงไซน์ไล่ 35 Hz–16 kHz • การทดสอบซ้าย/ขวาเป็นการฟังยืนยัน ไม่ใช่การวัดแยกช่องด้วยไมค์โมโน":["Lower the volume before every test • Sweep uses a 35 Hz–16 kHz sine sweep • Left/right tests are listening checks, not separate-channel measurements with a mono mic","每次测试前请降低音量 • 扫频使用 35 Hz–16 kHz 正弦波 • 左右声道测试用于听觉确认，并非使用单声道麦克风分别测量","毎回テスト前に音量を下げてください • Sweepは35 Hz～16 kHzのサイン波を使用 • 左右テストは聴感確認であり、モノラルマイクによる個別測定ではありません","매 테스트 전 음량을 낮추세요 • Sweep는 35Hz~16kHz 사인파 사용 • 좌/우 테스트는 청취 확인이며 모노 마이크로 채널을 따로 측정하지 않습니다"],"ใช้กับลำโพงภายนอกหรือหูฟังที่เปิดเสียงทดสอบ • ค่าที่ได้เป็นการประเมินสัมพัทธ์ ขึ้นกับไมค์ ระยะ และสภาพห้อง ไม่ใช่ผลแล็บที่สอบเทียบแล้ว":["Use with an external speaker or headphones playing the test tone • Results are relative estimates affected by the mic, distance and room, not calibrated lab measurements","请配合播放测试音的外接扬声器或耳机使用 • 结果为相对估算，受麦克风、距离和房间影响，并非经校准的实验室测量","テスト音を再生する外部スピーカーまたはヘッドホンで使用してください • 結果は相対的な推定値で、マイク・距離・部屋に左右され、校正済みの実験室測定値ではありません","테스트 톤을 재생하는 외부 스피커 또는 헤드폰과 함께 사용하세요 • 결과는 마이크, 거리, 공간에 영향을 받는 상대 추정치이며 보정된 실험실 측정값이 아닙니다"],"ไล่เสียงทีละความถี่และอ่านระดับที่ไมค์รับได้ เพื่อดูย่านที่เด่นหรืออ่อน":["Sweep each frequency and read the microphone level to identify strong or weak bands","逐个扫描频率并读取麦克风电平，以识别突出的或较弱的频段","周波数ごとに音をスイープし、マイクレベルを読み取って強い帯域と弱い帯域を確認","주파수를 하나씩 스윕하고 마이크 레벨을 읽어 강하거나 약한 대역 확인"],"เล่นโทน 1 kHz แล้ววิเคราะห์ฮาร์มอนิกอันดับ 2–5 ที่ไมค์รับได้":["Play a 1 kHz tone and analyze the 2nd–5th harmonics received by the microphone","播放 1 kHz 音调并分析麦克风接收到的第 2–5 次谐波","1 kHzトーンを再生し、マイクが受信した第2～5次高調波を解析","1kHz 톤을 재생하고 마이크에 입력된 2~5차 고조파 분석"],"ผลเป็นค่าประเมินจากไมค์ ไม่ใช่ค่า THD มาตรฐานของอุปกรณ์":["Microphone-based estimate, not the device's standardized THD value","基于麦克风的估算值，并非设备的标准 THD 值","マイクによる推定値であり、機器の標準THD値ではありません","마이크 기반 추정값이며 장치의 표준 THD 값이 아닙니다"],"Rainbow Flow • ไฟวิ่งไล่สี":["Rainbow Flow • Color-flow lights","Rainbow Flow • 彩虹流光","Rainbow Flow • レインボーフロー","Rainbow Flow • 레인보우 플로우"],"Bass Pulse • ไฟเต้นตามเบส":["Bass Pulse • Bass-reactive lights","Bass Pulse • 低音律动灯光","Bass Pulse • ベース連動ライト","Bass Pulse • 베이스 반응 조명"],"Edge Equalizer • ไฟแถบเสียง":["Edge Equalizer • Edge spectrum lights","Edge Equalizer • 边缘频谱灯","Edge Equalizer • エッジスペクトラムライト","Edge Equalizer • 엣지 스펙트럼 조명"],"Neon Comet • แสงดาววิ่ง":["Neon Comet • Moving comet light","Neon Comet • 流星灯光","Neon Comet • 流れる彗星ライト","Neon Comet • 움직이는 혜성 조명"],"Neon Strobe • แฟลชขอบไฟ":["Neon Strobe • Edge flash","Neon Strobe • 边缘闪光","Neon Strobe • エッジフラッシュ","Neon Strobe • 엣지 플래시"],"Turbo Chase • ไฟวิ่งเป็นชุด":["Turbo Chase • Sequential lights","Turbo Chase • 连续追逐灯","Turbo Chase • 連続チェイスライト","Turbo Chase • 연속 추적 조명"],"Star Spark • ประกายดาว":["Star Spark • Star sparkles","Star Spark • 星光闪烁","Star Spark • 星のきらめき","Star Spark • 별빛 반짝임"],"ปิดไฟ":["Lights off","关闭灯光","ライトをオフ","조명 끄기"],"จับเสียงภายใน":["Capture internal audio","捕获内部音频","内部音声をキャプチャ","내부 오디오 캡처"],"หยุดจับเสียง":["Stop capture","停止捕获","キャプチャを停止","캡처 중지"],"ขนาด / ความหนาของไฟ":["Light size / thickness","灯光大小 / 粗细","ライトのサイズ / 太さ","조명 크기 / 두께"],"ความเร็วไฟวิ่ง":["Light speed","灯光速度","ライト速度","조명 속도"],"ความแรงไฟกระพริบ":["Flash intensity","闪光强度","フラッシュ強度","플래시 강도"],"ความถี่การกระพริบ":["Flash frequency","闪烁频率","点滅周波数","깜박임 주파수"],"เลือกแบบสลับสีได้ หรือเลือกสีคงที่จากชุด 12 สีด้านล่าง":["Choose an automatic color mode or one of the 12 fixed colors below","选择自动切换模式，或从下方 12 种颜色中选择固定颜色","自動切替モード、または下の12色から固定色を選択","자동 색상 모드 또는 아래 12가지 고정 색상 중 선택"],"รูปแบบสลับสีอัตโนมัติ (4 แบบ)":["Automatic color modes (4 styles)","自动切换颜色模式（4种）","自動カラーモード（4種類）","자동 색상 모드 (4가지)"],"กดจับเสียงภายในเพื่อให้ไฟตอบสนองตามจังหวะเพลง":["Start internal audio capture to make the lights react to music","开始内部音频捕获，让灯光随音乐变化","内部音声キャプチャを開始してライトを音楽に連動させます","내부 오디오 캡처를 시작해 조명이 음악에 반응하도록 합니다"],"ปรับความเร็วและจังหวะกระพริบได้เอง • ค่ากระพริบ 0% คือปิดไฟกระพริบ":["Adjust speed and flash timing • 0% flash intensity disables flashing","可调整速度和闪烁节奏 • 闪烁强度为 0% 时关闭闪烁","速度と点滅タイミングを調整できます • 点滅強度0%で点滅をオフ","속도와 점멸 타이밍 조절 가능 • 점멸 강도 0%는 점멸 끄기"]});
  Object.assign(APP_I18N, {"ศิลปิน: ":["Artist: ","艺术家：","アーティスト：","아티스트: "],"อัลบั้ม: ":["Album: ","专辑：","アルバム：","앨범: "],"แอป: ":["App: ","应用：","アプリ：","앱: "],"พรีเซ็ตปัจจุบัน: ":["Current preset: ","当前预设：","現在のプリセット：","현재 프리셋: "],"ใช้พรีเซ็ต ":["Applied preset ","已应用预设 ","プリセットを適用：","프리셋 적용 "],"DSP มีข้อผิดพลาด • ":["DSP error • ","DSP 错误 • ","DSPエラー • ","DSP 오류 • "],"ระบบจับเสียงผิดพลาด: ":["Audio capture error: ","音频捕获错误：","音声キャプチャエラー：","오디오 캡처 오류: "],"เริ่มจับเสียงไม่สำเร็จ: ":["Could not start capture: ","无法开始捕获：","キャプチャを開始できません：","캡처 시작 실패: "],"จับเสียงภายในไม่สำเร็จ: ":["Internal audio capture failed: ","内部音频捕获失败：","内部音声キャプチャに失敗：","내부 오디오 캡처 실패: "],"สถานะการเชื่อมต่อ: ":["Connection status: ","连接状态：","接続状態：","연결 상태: "]," • ประเภท: ":[" • Type: "," • 类型："," • 種類："," • 유형: "]," | แหล่งข้อมูลแบตเตอรี่: ":[" | Battery source: "," | 电池数据来源："," | バッテリー情報源："," | 배터리 정보 출처: "]," | แรงดันไฟฟ้า: ไม่มีข้อมูลจากอุปกรณ์":[" | Voltage: No device data"," | 电压：无设备数据"," | 電圧：デバイス情報なし"," | 전압: 장치 데이터 없음"]," | อุณหภูมิแบตเตอรี่: ไม่มีข้อมูลจากอุปกรณ์":[" | Battery temperature: No device data"," | 电池温度：无设备数据"," | バッテリー温度：デバイス情報なし"," | 배터리 온도: 장치 데이터 없음"]," | สถานะชาร์จ: ไม่มีข้อมูลจากอุปกรณ์":[" | Charging status: No device data"," | 充电状态：无设备数据"," | 充電状態：デバイス情報なし"," | 충전 상태: 장치 데이터 없음"]," | สุขภาพแบตเตอรี่: ไม่มีข้อมูลจากอุปกรณ์":[" | Battery health: No device data"," | 电池健康：无设备数据"," | バッテリー状態：デバイス情報なし"," | 배터리 상태: 장치 데이터 없음"],"ค่าที่ตั้งอยู่ • EQ เปิด":["Configured • EQ on","已设置 • EQ 开启","設定済み • EQオン","설정됨 • EQ 켜짐"],"ค่าที่ตั้งอยู่ • EQ ปิด":["Configured • EQ off","已设置 • EQ 关闭","設定済み • EQオフ","설정됨 • EQ 꺼짐"],"แชนเนลซ้ายและขวาใช้ค่า EQ ชุดเดียวกัน":["Left and right channels share the same EQ settings","左右声道使用相同的 EQ 设置","左右チャンネルは同じEQ設定を使用します","좌우 채널은 동일한 EQ 설정 사용"],"พรีเซ็ตปัจจุบัน: AUTO-EQ • สมดุลอัตโนมัติ":["Current preset: AUTO-EQ • Automatic balance","当前预设：AUTO-EQ • 自动平衡","現在のプリセット：AUTO-EQ • 自動バランス","현재 프리셋: AUTO-EQ • 자동 균형"],"ปรับ EQ 31 แบนด์แล้ว • เบสแน่น กลางชัด แหลมไม่บาดหู • ระบบเผื่อ Headroom ป้องกันเสียงแตก":["31-band EQ adjusted • Firm bass, clear mids, smooth highs • Headroom reserved to prevent clipping","31 段 EQ 已调整 • 低音紧实、中音清晰、高音柔和 • 保留余量以防削波","31バンドEQを調整 • 締まった低音、明瞭な中音、耳に刺さらない高音 • クリッピング防止のヘッドルームを確保","31밴드 EQ 조정 완료 • 단단한 저음, 선명한 중음, 부드러운 고음 • 클리핑 방지를 위해 헤드룸 확보"],"AUTO-EQ ปรับกราฟ EQ อัตโนมัติแล้ว":["AUTO-EQ adjusted the EQ curve automatically","AUTO-EQ 已自动调整 EQ 曲线","AUTO-EQがEQカーブを自動調整しました","AUTO-EQ가 EQ 곡선을 자동 조정했습니다"],"วิเคราะห์ครบแล้ว • กราฟปรับฐานเทียบจุดที่ดังสุดเป็น 0 dB":["Analysis complete • Curve normalized to the loudest point at 0 dB","分析完成 • 曲线已将最高点归一化为 0 dB","解析完了 • 最も大きいポイントを0 dBとしてカーブを正規化","분석 완료 • 가장 큰 지점을 0dB로 그래프 정규화"],"วิเคราะห์เสร็จแล้ว กำลังใช้ค่าชดเชย AUTO-EQ":["Analysis complete. Applying AUTO-EQ compensation.","分析完成，正在应用 AUTO-EQ 补偿。","解析完了。AUTO-EQ補正を適用中です。","분석 완료. AUTO-EQ 보정 적용 중입니다."],"เทียบระดับสูงสุดในรอบนี้: เบส ":["Peak levels this run: Bass ","本轮峰值：低音 ","今回のピークレベル：ベース ","이번 측정 최고 레벨: 저음 "]," dB • กลาง ":[" dB • Mid "," dB • 中音 "," dB • ミッド "," dB • 중음 "]," dB • แหลม ":[" dB • Treble "," dB • 高音 "," dB • トレブル "," dB • 고음 "]," dB (เป็นค่าคร่าว ๆ)":[" dB (approximate values)"," dB（近似值）"," dB（概算値）"," dB (대략적인 값)"],"กำลังวัด ":["Measuring ","正在测量 ","測定中 ","측정 중 "],"กำลังไล่ความถี่ 35 Hz–":["Sweeping 35 Hz–","正在扫描 35 Hz–","35 Hz～をスイープ中","35Hz~ 스윕 중"]," Hz • 10 วินาที":[" Hz • 10 seconds"," Hz • 10 秒"," Hz • 10秒"," Hz • 10초"]," 440 Hz • สัญญาณ ":[" 440 Hz • Signal "," 440 Hz • 信号 "," 440 Hz • 信号 "," 440Hz • 신호 "],"เลือก PEQ band ":["Select PEQ band ","选择 PEQ 频段 ","PEQバンドを選択 ","PEQ 밴드 선택 "],"พรีเซ็ตปัจจุบัน: กำหนดเอง":["Current preset: Custom","当前预设：自定义","現在のプリセット：カスタム","현재 프리셋: 사용자 지정"],"กลาง (0%)":["Center (0%)","居中（0%）","中央（0%）","중앙 (0%)"],"ซ้าย ":["Left ","左 ","左 ","왼쪽 "],"ขว ":["Right ","右 ","右 ","오른쪽 "],"เปิดใช้งาน":["Enabled","已启用","有効","활성화됨"],"ปิดใช้งาน":["Disabled","已禁用","無効","비활성화됨"],"เปิด":["On","开启","オン","켜짐"],"ปิด":["Off","关闭","オフ","꺼짐"],"เบสหนัก":["Heavy bass","重低音","重低音","강한 저음"],"เบสนุ่มลึก":["Soft deep bass","柔和深沉低音","柔らかく深い低音","부드럽고 깊은 저음"],"เสียงร้อง":["Vocals","人声","ボーカル","보컬"],"ร้องหวาน":["Sweet vocals","甜美人声","甘いボーカル","부드러운 보컬"],"สเปกตรัมเสียง":["Audio spectrum","音频频谱","オーディオスペクトラム","오디오 스펙트럼"]});
  Object.assign(APP_I18N, {"31 แบนด์":["31 bands","31 个频段","31バンド","31밴드"],"15 แบนด์":["15 bands","15 个频段","15バンド","15밴드"],"10 แบนด์":["10 bands","10 个频段","10バンド","10밴드"],"ปรับความดังเสียงไมค์ที่ส่งผ่านแอปนี้เท่านั้น แนะนำให้ใช้หูฟังเพื่อป้องกันเสียงหวีด":["Adjusts only microphone audio routed through this app. Headphones are recommended to prevent feedback.","仅调整通过此应用传输的麦克风音量。建议使用耳机以避免啸叫。","このアプリ経由のマイク音量のみを調整します。ハウリング防止のためヘッドホンを推奨します。","이 앱을 통해 전달되는 마이크 음량만 조절합니다. 하울링 방지를 위해 헤드폰 사용을 권장합니다."],"ระดับเสียงของอุปกรณ์ (Device Volume)":["Device volume","设备音量","デバイス音量","장치 음량"],"ภาษาแอป":["App language","应用语言","アプリの言語","앱 언어"],"เลือกภาษาที่ต้องการใช้ในทุกหน้าของแอป":["Choose the language used throughout the app","选择整个应用使用的语言","アプリ全体で使用する言語を選択","앱 전체에서 사용할 언어 선택"],"ไทย":["Thai","泰语","タイ語","태국어"],"ธีม: Thanadon Flame":["Theme: Thanadon Flame","主题：Thanadon Flame","テーマ：Thanadon Flame","테마: Thanadon Flame"],"ซ่อนสถานะ":["Hide status","隐藏状态","状態を隠す","상태 숨기기"],"กำลังแสดงค่าปัจจุบัน":["Showing current values","正在显示当前值","現在値を表示中","현재 값 표시 중"],"แสดงสีธีม":["Show themes","显示主题","テーマを表示","테마 표시"],"ซ่อนสีธีม":["Hide themes","隐藏主题","テーマを非表示","테마 숨기기"]});
  Object.assign(APP_I18N, {"ซับนุ่มลึก":["Soft deep sub","柔和深沉超低音","柔らかく深いサブ","부드럽고 깊은 서브"],"ปิดไฟวิ่งแล้ว":["Lighting effects stopped","灯光效果已关闭","ライト効果を停止しました","조명 효과 중지됨"],"ไฟกำลังตอบสนองตามจังหวะเพลง":["Lights are reacting to the music","灯光正在随音乐响应","ライトが音楽に反応中","조명이 음악에 반응 중"],"เปิดจับเสียงภายในเพื่อให้ไฟวิ่งตามจังหวะเพลง":["Start internal audio capture to sync lights with music","开始内部音频捕获以使灯光跟随音乐","内部音声キャプチャを開始してライトを音楽に同期","내부 오디오 캡처를 시작해 조명을 음악에 동기화"],"กำหนดเอง":["Custom","自定义","カスタム","사용자 지정"],"พรีเซ็ต":["Preset","预设","プリセット","프리셋"],"แบนด์":["Band","频段","バンド","밴드"]," ย่าน":[" bands"," 个频段","バンド","개 밴드"],"ค่าที่เปลี่ยน":["Changed values","已更改数值","変更された値","변경된 값"],"โหมดเบส":["Bass mode","低音模式","ベースモード","베이스 모드"],"ความเข้มเบส":["Bass intensity","低音强度","ベースの強さ","베이스 강도"],"Master รวม":["Master total","主音量总计","マスター合計","마스터 합계"]," แล้ว":[" applied"," 已应用"," を適用しました"," 적용됨"],"DSP พร้อมทำงาน":["DSP ready","DSP 已就绪","DSP準備完了","DSP 준비 완료"],"ไม่ทราบสาเหตุ":["Unknown reason","未知原因","不明な理由","알 수 없는 이유"],"เปิดใช้งาน EQ":["Enable EQ","启用 EQ","EQを有効化","EQ 활성화"],"In-app EQ • ทดสอบในแอป":["In-app EQ • In-app testing","应用内 EQ • 应用内测试","アプリ内EQ • アプリ内テスト","앱 내 EQ • 앱 내 테스트"],"เบราว์เซอร์ไม่รองรับ Web Audio":["Browser does not support Web Audio","浏览器不支持 Web Audio","ブラウザーはWeb Audioに対応していません","브라우저가 Web Audio를 지원하지 않습니다"],"สถานะสัญญาณ: ระดับสูง อาจเกิดคลิปปิง":["Signal status: High level, clipping may occur","信号状态：电平过高，可能发生削波","信号状態：レベルが高く、クリッピングの可能性があります","신호 상태: 레벨이 높아 클리핑이 발생할 수 있습니다"],"หยุดเสียงทดสอบแล้ว":["Test tone stopped","测试音已停止","テスト音を停止しました","테스트 톤 중지됨"],"กำลังเล่นเสียงทดสอบ 60 Hz":["Playing 60 Hz test tone","正在播放 60 Hz 测试音","60 Hzテスト音を再生中","60Hz 테스트 톤 재생 중"],"เริ่มเสียงทดสอบไม่สำเร็จ":["Could not start test tone","无法启动测试音","テスト音を開始できませんでした","테스트 톤 시작 실패"],"แสดงคลื่นเสียง":["Show spectrum","显示频谱","スペクトラムを表示","스펙트럼 표시"],"ไม่พบระบบอ่านคลื่นเสียงใน APK":["Audio spectrum reader not found in APK","APK 中未找到音频频谱读取模块","APKにスペクトラム読み取り機能がありません","APK에서 오디오 스펙트럼 리더를 찾을 수 없습니다"],"ระบบจับเสียงทำงาน • ยังไม่ได้รับเสียงจากแอปต้นทาง":["Capture is active • No audio received from the source app yet","捕获已启动 • 尚未收到源应用的音频","キャプチャ中 • ソースアプリから音声を受信していません","캡처 활성화 • 원본 앱에서 오디오가 아직 수신되지 않음"],"ระบบจับเสียงหยุดทำงาน":["Audio capture stopped","音频捕获已停止","音声キャプチャを停止しました","오디오 캡처 중지됨"],"กำลังเล่นเพลง • พบสัญญาณเสียง":["Music playing • Audio signal detected","正在播放音乐 • 检测到音频信号","音楽再生中 • 音声信号を検出","음악 재생 중 • 오디오 신호 감지"],"กำลังจับเสียง • รอเพลงเล่น":["Capturing audio • Waiting for music","正在捕获音频 • 等待音乐播放","音声キャプチャ中 • 音楽を待機","오디오 캡처 중 • 음악 대기 중"],"กำลังเริ่มระบบจับเสียง...":["Starting audio capture...","正在启动音频捕获...","音声キャプチャを開始中...","오디오 캡처 시작 중..."],"ระบบจับเสียงหยุดทำงาน • ลองเริ่มใหม่":["Audio capture stopped • Try starting again","音频捕获已停止 • 请尝试重新启动","音声キャプチャが停止しました • 再度開始してください","오디오 캡처 중지됨 • 다시 시작해 보세요"],"อ่านสัญญาณเสียงไม่ได้":["Unable to read audio signal","无法读取音频信号","音声信号を読み取れません","오디오 신호를 읽을 수 없습니다"],"กำลังตรวจสอบระบบจับเสียงภายใน...":["Checking internal audio capture...","正在检查内部音频捕获...","内部音声キャプチャを確認中...","내부 오디오 캡처 확인 중..."],"ไม่พบระบบจับเสียงภายในใน APK นี้":["Internal audio capture is not available in this APK","此 APK 中没有内部音频捕获功能","このAPKでは内部音声キャプチャを利用できません","이 APK에서는 내부 오디오 캡처를 사용할 수 없습니다"],"ไม่พบ Native Internal Audio Capture":["Native internal audio capture not found","未找到原生内部音频捕获","ネイティブ内部音声キャプチャが見つかりません","네이티브 내부 오디오 캡처를 찾을 수 없습니다"],"กรุณายืนยันคำขอจับเสียงจาก Android...":["Please confirm the audio capture request from Android...","请在 Android 中确认音频捕获请求...","Androidの音声キャプチャ要求を確認してください...","Android 오디오 캡처 요청을 확인하세요..."],"อนุญาตจับเสียงแล้ว • กำลังรอสัญญาณเสียง":["Audio capture allowed • Waiting for audio signal","已允许音频捕获 • 正在等待音频信号","音声キャプチャを許可しました • 音声信号を待機中","오디오 캡처 허용됨 • 오디오 신호 대기 중"],"กำลังรอสัญญาณเพลงเพื่อขับไฟวิ่ง":["Waiting for music signal to drive the lights","正在等待音乐信号以驱动灯光","ライトを動かす音楽信号を待機中","조명을 구동할 음악 신호 대기 중"],"Android จะขออนุญาตก่อนจับเสียง • แอปต้นทางต้องอนุญาตการจับเสียงด้วย • แอปนี้อ่านเฉพาะเสียง ไม่บันทึกภาพหน้าจอ":["Android asks for permission before capture • The source app must allow audio capture • This app reads audio only and does not record the screen","Android 会在捕获前请求权限 • 源应用也必须允许音频捕获 • 此应用仅读取音频，不录制屏幕","キャプチャ前にAndroidが許可を求めます • ソースアプリ側も音声キャプチャを許可する必要があります • このアプリは音声のみを読み取り画面を録画しません","캡처 전에 Android가 권한을 요청합니다 • 원본 앱도 오디오 캡처를 허용해야 합니다 • 이 앱은 오디오만 읽고 화면을 녹화하지 않습니다"],"หยุดจับเสียงภายในแล้ว":["Internal audio capture stopped","内部音频捕获已停止","内部音声キャプチャを停止しました","내부 오디오 캡처 중지됨"],"รอเพลงเล่น • ไฟจะตอบสนองเมื่อมีสัญญาณเสียง":["Waiting for music • Lights react when an audio signal is detected","等待音乐播放 • 检测到音频信号时灯光会响应","音楽を待機中 • 音声信号を検出するとライトが反応します","음악 대기 중 • 오디오 신호가 감지되면 조명이 반응합니다"],"ปิดการแสดงข้อมูลเพลงแล้ว":["Music information display turned off","已关闭歌曲信息显示","曲情報の表示をオフにしました","음악 정보 표시를 껐습니다"],"ฟังก์ชันนี้ใช้งานผ่าน APK Android":["This feature is available in the Android APK","此功能仅在 Android APK 中可用","この機能はAndroid APKで利用できます","이 기능은 Android APK에서 사용할 수 있습니다"],"ต้องอนุญาตก่อนใช้งาน":["Permission required before use","使用前需要授权","使用前に許可が必要です","사용 전에 권한이 필요합니다"],"เปิดสิทธิ์การเข้าถึงการแจ้งเตือนของ No12":["Open No12 notification access settings","打开 No12 通知访问权限设置","No12の通知アクセス設定を開く","No12 알림 접근 설정 열기"],"รออนุญาต":["Waiting for permission","等待授权","許可待ち","권한 대기 중"],"กำลังเล่นสื่อ":["Media playing","正在播放媒体","メディア再生中","미디어 재생 중"],"ไม่มีข้อมูล":["No information","无信息","情報なし","정보 없음"],"ไม่ทราบชื่อ":["Unknown name","未知名称","不明な名前","알 수 없는 이름"],"กำลังเล่นสื่ออยู่":["Media is playing","媒体正在播放","メディアを再生中","미디어 재생 중"],"พบสื่อในเครื่อง":["Media detected on device","检测到设备媒体","デバイス上のメディアを検出","기기에서 미디어 감지됨"],"ยังไม่มีเพลงหรือคลิปที่กำลังเล่น":["No song or video is currently playing","当前没有正在播放的歌曲或视频","現在再生中の曲や動画はありません","현재 재생 중인 음악이나 동영상이 없습니다"],"แอป: รอ Media Session":["App: Waiting for Media Session","应用：等待 Media Session","アプリ：Media Sessionを待機中","앱: Media Session 대기 중"],"กำลังรอข้อมูลจาก Android":["Waiting for data from Android","正在等待 Android 数据","Androidからのデータを待機中","Android 데이터 대기 중"],"ว่าง":["Idle","空闲","待機中","대기"],"อ่านข้อมูล Media Session ไม่สำเร็จ":["Could not read Media Session information","无法读取 Media Session 信息","Media Session情報を読み取れませんでした","Media Session 정보를 읽을 수 없습니다"],"ตรวจสอบได้ใน APK Android เท่านั้น":["Available only in the Android APK","仅可在 Android APK 中检查","Android APKでのみ確認できます","Android APK에서만 확인할 수 있습니다"],"ต้องใช้รุ่นที่ติดตั้งบน Android เพื่ออ่านอุปกรณ์เสียงจากระบบ":["Install the Android version to read system audio devices","需要安装 Android 版本才能读取系统音频设备","システムのオーディオ機器を読み取るにはAndroid版が必要です","시스템 오디오 장치를 읽으려면 Android 설치 버전이 필요합니다"],"เชื่อมต่อ Bluetooth":["Connect Bluetooth","连接蓝牙","Bluetoothを接続","Bluetooth 연결"],"ใช้อุปกรณ์ USB Audio":["Using USB audio device","使用 USB 音频设备","USBオーディオ機器を使用中","USB 오디오 장치 사용"],"เชื่อมต่อหูฟัง / อุปกรณ์แบบสาย":["Connect wired headphones / device","连接有线耳机 / 设备","有線ヘッドホン / 機器を接続","유선 헤드폰 / 장치 연결"],"เชื่อมต่อเอาต์พุต HDMI":["Connect HDMI output","连接 HDMI 输出","HDMI出力を接続","HDMI 출력 연결"],"ใช้ลำโพงมือถือ":["Using phone speaker","使用手机扬声器","スマートフォンのスピーカーを使用中","휴대폰 스피커 사용"],"ไม่สามารถตรวจสอบอุปกรณ์เสียงได้":["Unable to check audio devices","无法检查音频设备","オーディオ機器を確認できません","오디오 장치를 확인할 수 없습니다"],"ตรวจพบอุปกรณ์เสียงภายนอก":["External audio device detected","检测到外部音频设备","外部オーディオ機器を検出","외부 오디오 장치 감지"],"ไม่พบอุปกรณ์เสียงภายนอก":["No external audio device found","未找到外部音频设备","外部オーディオ機器が見つかりません","외부 오디오 장치를 찾을 수 없음"],"อ่านสถานะอุปกรณ์เสียงไม่สำเร็จ":["Could not read audio device status","无法读取音频设备状态","オーディオ機器の状態を読み取れませんでした","오디오 장치 상태를 읽을 수 없습니다"],"กำลังลองตรวจสอบใหม่อัตโนมัติ":["Retrying automatically","正在自动重试","自動的に再確認中","자동으로 다시 확인 중"],"อุปกรณ์นี้ไม่รองรับการรับเสียงไมค์ใน WebView":["This device does not support microphone input in WebView","此设备的 WebView 不支持麦克风输入","このデバイスのWebViewはマイク入力に対応していません","이 장치의 WebView는 마이크 입력을 지원하지 않습니다"],"กำลังขออนุญาตไมโครโฟน…":["Requesting microphone permission…","正在请求麦克风权限…","マイクの許可を要求中…","마이크 권한 요청 중…"],"กำลังส่งเสียงไมค์ผ่านแอป":["Routing microphone audio through the app","正在通过应用传输麦克风音频","アプリ経由でマイク音声を送信中","앱을 통해 마이크 오디오 전달 중"],"เปิดไมโครโฟนแล้ว • ควรใช้หูฟังเพื่อป้องกันเสียงหวีด":["Microphone enabled • Use headphones to prevent feedback","麦克风已启用 • 建议使用耳机以防啸叫","マイクオン • ハウリング防止のためヘッドホンを使用してください","마이크 켜짐 • 하울링 방지를 위해 헤드폰을 사용하세요"],"ไม่ได้รับอนุญาตใช้ไมโครโฟน":["Microphone permission denied","麦克风权限被拒绝","マイクの使用が許可されていません","마이크 권한이 거부되었습니다"],"เปิดไมโครโฟนไม่สำเร็จ":["Could not enable microphone","无法启用麦克风","マイクをオンにできませんでした","마이크를 켤 수 없습니다"],"ใช้ได้ใน APK Android":["Available in the Android APK","可在 Android APK 中使用","Android APKで利用可能","Android APK에서 사용 가능"],"ล็อกโดยระบบ":["Locked by system","系统锁定","システムによってロック","시스템에 의해 잠김"],"อ่านระดับเสียงไม่ได้":["Could not read volume level","无法读取音量级别","音量レベルを読み取れませんでした","음량 수준을 읽을 수 없습니다"],"ต้องใช้ APK Android รุ่นใหม่":["Requires a newer Android APK","需要较新的 Android APK","新しいAndroid APKが必要です","최신 Android APK가 필요합니다"],"ฟังก์ชันอ่านแบตเตอรี่ Bluetooth ยังไม่พร้อมใช้งานในรุ่นนี้":["Bluetooth battery reading is not available in this version","此版本暂不支持读取蓝牙电量","このバージョンではBluetoothバッテリーの読み取りを利用できません","이 버전에서는 Bluetooth 배터리 읽기를 사용할 수 없습니다"],"เชื่อมต่ออยู่":["Connected","已连接","接続済み","연결됨"],"ไม่ได้เชื่อมต่อ":["Not connected","未连接","未接続","연결되지 않음"],"อุปกรณ์ไม่ได้ส่งข้อมูลระดับแบตเตอรี่":["The device does not report battery level","设备未报告电池电量","デバイスはバッテリー残量を報告していません","장치가 배터리 잔량을 보고하지 않습니다"],"ต้องอนุญาตสิทธิ์อุปกรณ์ใกล้เคียง":["Nearby devices permission required","需要附近设备权限","付近のデバイス権限が必要です","주변 기기 권한이 필요합니다"],"กดตรวจแบตเตอรี่อีกครั้งและอนุญาต Bluetooth":["Check the battery again and allow Bluetooth access","再次检查电量并允许蓝牙访问","バッテリーを再確認しBluetoothアクセスを許可してください","배터리를 다시 확인하고 Bluetooth 접근을 허용하세요"],"อุปกรณ์ Bluetooth":["Bluetooth device","蓝牙设备","Bluetooth機器","Bluetooth 장치"],"ระดับแบตเตอรี่ที่อุปกรณ์รายงานจริง":["Battery level reported by the device","设备报告的实际电量","デバイスが報告したバッテリー残量","장치가 보고한 배터리 잔량"],"ไม่สามารถยืนยันระดับแบตเตอรี่ได้":["Unable to verify battery level","无法确认电池电量","バッテリー残量を確認できません","배터리 잔량을 확인할 수 없습니다"],"ยังไม่พบอุปกรณ์ Bluetooth":["No Bluetooth device found yet","尚未发现蓝牙设备","Bluetooth機器がまだ見つかりません","Bluetooth 장치를 아직 찾지 못했습니다"],"อุปกรณ์นี้อาจไม่รองรับการรายงานเปอร์เซ็นต์แบตเตอรี่":["This device may not report battery percentage","此设备可能不支持报告电池百分比","このデバイスはバッテリー残量のパーセント報告に対応していない可能性があります","이 장치는 배터리 백분율 보고를 지원하지 않을 수 있습니다"],"อ่านแบตเตอรี่ไม่สำเร็จ":["Could not read battery","无法读取电池信息","バッテリーを読み取れませんでした","배터리를 읽을 수 없습니다"],"ตรวจสอบสิทธิ์อุปกรณ์ใกล้เคียงหรือเชื่อมต่อ Bluetooth ใหม่":["Check nearby-device permission or reconnect Bluetooth","检查附近设备权限或重新连接蓝牙","付近のデバイス権限を確認するかBluetoothを再接続してください","주변 기기 권한을 확인하거나 Bluetooth를 다시 연결하세요"],"กรุณาใช้ APK Android รุ่นที่รองรับการควบคุมเพลง":["Use an Android APK version that supports media controls","请使用支持媒体控制的 Android APK 版本","メディア操作に対応したAndroid APKを使用してください","미디어 제어를 지원하는 Android APK 버전을 사용하세요"],"แอปต้นทางไม่รองรับคำสั่งนี้":["The source app does not support this command","源应用不支持此命令","ソースアプリはこのコマンドに対応していません","원본 앱이 이 명령을 지원하지 않습니다"],"ส่งคำสั่งควบคุมเพลงไม่สำเร็จ":["Could not send media control command","无法发送媒体控制命令","メディア操作コマンドを送信できませんでした","미디어 제어 명령을 보내지 못했습니다"],"ต้องติดตั้ง APK Android รุ่นที่รองรับ":["A supported Android APK must be installed","必须安装受支持的 Android APK","対応するAndroid APKをインストールする必要があります","지원되는 Android APK를 설치해야 합니다"],"กำลังวิเคราะห์เสียงจากไมโครโฟน":["Analyzing microphone audio","正在分析麦克风音频","マイク音声を解析中","마이크 오디오 분석 중"],"เปิดไมค์แล้ว • รอรับเสียง":["Microphone on • Waiting for audio","麦克风已开启 • 等待音频","マイクオン • 音声を待機中","마이크 켜짐 • 오디오 대기 중"],"WebView นี้ไม่รองรับไมโครโฟน":["This WebView does not support the microphone","此 WebView 不支持麦克风","このWebViewはマイクに対応していません","이 WebView는 마이크를 지원하지 않습니다"],"อุปกรณ์ไม่รองรับ Web Audio":["Device does not support Web Audio","设备不支持 Web Audio","デバイスはWeb Audioに対応していません","장치가 Web Audio를 지원하지 않습니다"],"ยกเลิกการวิเคราะห์แล้ว":["Analysis cancelled","分析已取消","解析をキャンセルしました","분석 취소됨"],"เปิดไมค์แล้ว • วางมือถือห่างลำโพงประมาณ 30–50 ซม.":["Microphone on • Place the phone 30–50 cm from the speaker","麦克风已开启 • 将手机放在距离扬声器约 30–50 厘米处","マイクオン • スピーカーから約30～50 cm離してスマートフォンを置いてください","마이크 켜짐 • 스피커에서 30~50cm 떨어진 곳에 휴대폰을 놓으세요"],"เปิดตัววิเคราะห์ไม่ได้: ":["Could not start analyzer: ","无法启动分析器：","アナライザーを起動できません：","분석기를 시작할 수 없습니다: "],"ตรวจสอบสิทธิ์ไมโครโฟน":["Check microphone permission","检查麦克风权限","マイクの許可を確認してください","마이크 권한을 확인하세요"],"ปิดไมโครโฟนวิเคราะห์แล้ว":["Analysis microphone turned off","分析麦克风已关闭","解析用マイクをオフにしました","분석 마이크 꺼짐"],"สั่งหยุดเสียงแล้ว":["Stop audio command sent","已发送停止音频命令","音声停止を指示しました","오디오 중지 명령 전송됨"],"ระบบเสียงยังไม่พร้อม (AudioContext ไม่ทำงาน)":["Audio system is not ready (AudioContext is inactive)","音频系统尚未就绪（AudioContext 未运行）","オーディオシステムの準備ができていません（AudioContextが動作していません）","오디오 시스템이 준비되지 않았습니다 (AudioContext 비활성)"],"อัตราสุ่มเสียงของอุปกรณ์ไม่รองรับช่วงความถี่นี้":["The device sample rate does not support this frequency range","设备采样率不支持此频率范围","デバイスのサンプルレートはこの周波数範囲に対応していません","장치 샘플 레이트가 이 주파수 범위를 지원하지 않습니다"],"Sweep เสร็จแล้ว":["Sweep complete","扫频完成","スイープ完了","스윕 완료"],"เริ่ม Sweep ไม่สำเร็จ: ":["Could not start sweep: ","无法开始扫频：","スイープを開始できません：","스윕 시작 실패: "],"ตรวจสอบระบบเสียง":["Check the audio system","检查音频系统","オーディオシステムを確認してください","오디오 시스템을 확인하세요"],"กำลังทดสอบช่องซ้าย":["Testing left channel","正在测试左声道","左チャンネルをテスト中","왼쪽 채널 테스트 중"],"กำลังทดสอบช่องขวา":["Testing right channel","正在测试右声道","右チャンネルをテスト中","오른쪽 채널 테스트 중"],"L เท่านั้น":["Left only","仅左声道","左のみ","왼쪽만"],"R เท่านั้น":["Right only","仅右声道","右のみ","오른쪽만"]," ช่อง":[" channel"," 声道"," チャンネル"," 채널"],"ทดสอบช่องเสียงไม่สำเร็จ: ":["Channel test failed: ","声道测试失败：","チャンネルテストに失敗しました：","채널 테스트 실패: "],"หยุดการวิเคราะห์แล้ว":["Analysis stopped","分析已停止","解析を停止しました","분석 중지됨"],"กำลังขอสิทธิ์ไมโครโฟน…":["Requesting microphone permission…","正在请求麦克风权限…","マイクの許可を要求中…","마이크 권한 요청 중…"],"วิเคราะห์ไม่สำเร็จ: ":["Analysis failed: ","分析失败：","解析に失敗しました：","분석 실패: "],"ตรวจสอบไมโครโฟน":["Check the microphone","检查麦克风","マイクを確認してください","마이크를 확인하세요"],"กำลังเตรียมไมโครโฟนและโทนทดสอบ…":["Preparing microphone and test tone…","正在准备麦克风和测试音…","マイクとテスト音を準備中…","마이크와 테스트 톤 준비 중…"],"วัดไม่ได้":["Unable to measure","无法测量","測定できません","측정할 수 없음"],"ฮาร์มอนิก 2–5: ":["Harmonics 2–5: ","谐波 2–5：","高調波 2～5：","고조파 2~5: "]," | ค่าประเมินจากไมค์ อาจรวมเสียงห้องและการประมวลผลของ Android":[" | Microphone estimate; may include room sound and Android processing"," | 麦克风估算值；可能包含房间声音和 Android 处理影响"," | マイクによる推定値。部屋の音やAndroid処理が含まれる場合があります"," | 마이크 추정값이며 공간 소리와 Android 처리가 포함될 수 있습니다"],"ประเมินเสร็จแล้ว • ไม่ใช่ค่า THD มาตรฐาน":["Estimate complete • Not a standardized THD value","估算完成 • 非标准 THD 值","推定完了 • 標準THD値ではありません","추정 완료 • 표준 THD 값이 아닙니다"],"วัดไม่สำเร็จ: ":["Measurement failed: ","测量失败：","測定に失敗しました：","측정 실패: "],"บันทึกค่ากำหนดเองแล้ว":["Custom settings saved","自定义设置已保存","カスタム設定を保存しました","사용자 설정 저장됨"],"ปรับไม่ได้":["Unable to adjust","无法调整","調整できません","조정할 수 없음"],"ปรับระดับเสียงไม่ได้: ":["Could not adjust volume: ","无法调整音量：","音量を調整できません：","음량 조정 실패: "],"ไม่ทราบแอป":["Unknown app","未知应用","不明なアプリ","알 수 없는 앱"],"อ่านสถานะเซสชัน Android แล้ว":["Read Android session status","已读取 Android 会话状态","Androidセッション状態を読み取りました","Android 세션 상태 읽음"],"ไม่พบข้อมูลเซสชันเสียง Android • EQ ทดสอบได้เฉพาะภายในแอป":["No Android audio session data • EQ testing is available only in-app","未找到 Android 音频会话数据 • EQ 仅可在应用内测试","Androidオーディオセッション情報がありません • EQテストはアプリ内のみ利用可能","Android 오디오 세션 데이터 없음 • EQ 테스트는 앱 내에서만 가능"],"ไม่พบข้อมูลเซสชันเสียงจาก Android":["No audio session data from Android","未从 Android 获取音频会话数据","Androidからオーディオセッション情報を取得できません","Android에서 오디오 세션 데이터를 찾을 수 없습니다"],"ปรับเสียง":["Adjust audio","调整音频","音声を調整","오디오 조정"],"ใส่ค่าที่ต้องการ ":["Enter desired value ","输入所需数值 ","希望する値を入力 ","원하는 값 입력 "]});
  Object.assign(APP_I18N, {"ซับนุ่มลึก 20–120 Hz • อิ่มนุ่มที่ 48 Hz ลดแรงสั่นต่ำกว่า 24 Hz และคุมย่านบวม":["Soft deep sub 20–120 Hz • Full at 48 Hz, reduced rumble below 24 Hz and controlled boom","柔和深沉超低音 20–120 Hz • 48 Hz 饱满，减少 24 Hz 以下震动并控制浑浊","柔らかく深いサブ20～120 Hz • 48 Hzを豊かにし、24 Hz以下の振動と膨らみを抑制","부드럽고 깊은 서브 20~120Hz • 48Hz를 풍성하게, 24Hz 이하 진동과 부밍 억제"],"ทดสอบสัญญาณ & วัดคลิปปิงในตัว:":["Signal test & built-in clipping meter:","信号测试和内置削波计：","信号テストと内蔵クリッピングメーター：","신호 테스트 및 내장 클리핑 미터:"]});
  Object.assign(APP_I18N, {" dB • กลาง ":[" dB • Mid "," dB • 中音 "," dB • ミッド "," dB • 중음 "]," dB • แหลม ":[" dB • Treble "," dB • 高音 "," dB • トレブル "," dB • 고음 "]," dB (เป็นค่าคร่าว ๆ)":[" dB (approximate)"," dB（近似值）"," dB（概算）"," dB (근사값)"]," Hz • 10 วินาที":[" Hz • 10 seconds"," Hz • 10 秒"," Hz • 10秒"," Hz • 10초"]," • Output ":[" • Output "," • 输出 "," • 出力 "," • 출력 "]," • ID ":[" • ID "," • ID "," • ID "," • ID "],"วินาที":["seconds","秒","秒","초"],"กำลังไล่ความถี่ 35 Hz–":["Sweeping 35 Hz–","正在扫描 35 Hz–","35 Hz～をスイープ中","35Hz~ 스윕 중"]});
  Object.assign(APP_I18N, {"ไม่พบ Native DSP Plugin ใน APK นี้":["Native DSP plugin not found in this APK","此 APK 中未找到原生 DSP 插件","このAPKにネイティブDSPプラグインがありません","이 APK에서 네이티브 DSP 플러그인을 찾을 수 없습니다"],"กำลังวิเคราะห์เสียงภายในเครื่อง":["Analyzing internal audio","正在分析内部音频","内部音声を解析中","내부 오디오 분석 중"],"ไม่พบ Media Session ที่ควบคุมได้":["No controllable Media Session found","未找到可控制的 Media Session","操作可能なMedia Sessionが見つかりません","제어 가능한 Media Session을 찾을 수 없습니다"],"คำสั่งควบคุมสื่อไม่ถูกต้อง":["Invalid media control command","媒体控制命令无效","メディア操作コマンドが無効です","잘못된 미디어 제어 명령"],"แอปต้นทางอาจไม่รองรับคำสั่งนี้":["The source app may not support this command","源应用可能不支持此命令","ソースアプリはこのコマンドに対応していない可能性があります","원본 앱이 이 명령을 지원하지 않을 수 있습니다"],"เปิดหน้าสิทธิ์การแจ้งเตือนไม่สำเร็จ: ":["Could not open notification permission settings: ","无法打开通知权限设置：","通知権限設定を開けませんでした：","알림 권한 설정을 열 수 없습니다: "],"การจับเสียงจากแอปอื่นต้องใช้ Android 10 ขึ้นไป":["Capturing audio from other apps requires Android 10 or later","捕获其他应用的音频需要 Android 10 或更高版本","他のアプリの音声をキャプチャするにはAndroid 10以降が必要です","다른 앱의 오디오를 캡처하려면 Android 10 이상이 필요합니다"],"ยังไม่ได้รับสิทธิ์ RECORD_AUDIO สำหรับจับเสียงจากแอปอื่น":["RECORD_AUDIO permission has not been granted to capture audio from other apps","尚未获得捕获其他应用音频所需的 RECORD_AUDIO 权限","他のアプリの音声キャプチャに必要なRECORD_AUDIO権限がありません","다른 앱의 오디오 캡처를 위한 RECORD_AUDIO 권한이 없습니다"],"เปิดหน้าขออนุญาตจับเสียงไม่ได้: ":["Could not open audio capture permission screen: ","无法打开音频捕获权限页面：","音声キャプチャ許可画面を開けませんでした：","오디오 캡처 권한 화면을 열 수 없습니다: "],"ไม่ได้รับอนุญาตให้จับเสียงภายในเครื่อง":["Permission to capture internal audio was not granted","未获准捕获内部音频","内部音声キャプチャが許可されていません","내부 오디오 캡처 권한이 허용되지 않았습니다"],"เริ่มระบบจับเสียงไม่ได้: ":["Could not start audio capture: ","无法启动音频捕获：","音声キャプチャを開始できません：","오디오 캡처를 시작할 수 없습니다: "],"อุปกรณ์ไม่รองรับ Output Mix Visualizer":["Device does not support Output Mix Visualizer","设备不支持 Output Mix Visualizer","デバイスはOutput Mix Visualizerに対応していません","장치가 Output Mix Visualizer를 지원하지 않습니다"],"ตั้งค่าขนาด FFT ไม่สำเร็จ (":["Could not set FFT size (","无法设置 FFT 大小（","FFTサイズを設定できませんでした（","FFT 크기를 설정하지 못했습니다 ("],"เริ่มอ่าน FFT ไม่สำเร็จ (":["Could not start FFT reading (","无法开始读取 FFT（","FFT読み取りを開始できませんでした（","FFT 읽기를 시작하지 못했습니다 ("],"เปิด Output Mix Visualizer ไม่สำเร็จ (":["Could not start Output Mix Visualizer (","无法启动 Output Mix Visualizer（","Output Mix Visualizerを開始できませんでした（","Output Mix Visualizer를 시작하지 못했습니다 ("],"เครื่องไม่อนุญาตให้อ่านเสียงรวมโดยไม่จับคู่แอป: ":["The device does not allow reading the output mix without matching an app: ","设备不允许在不匹配应用的情况下读取输出混音：","デバイスはアプリを指定せずに出力ミックスを読み取ることを許可していません：","장치가 앱을 지정하지 않고 출력 믹스를 읽는 것을 허용하지 않습니다: "],"ไม่สามารถใช้ DSP ได้: ":["DSP unavailable: ","无法使用 DSP：","DSPを使用できません：","DSP를 사용할 수 없습니다: "],"ลำโพงมือถือ":["Phone speaker","手机扬声器","スマートフォンのスピーカー","휴대폰 스피커"],"ไม่พบอุปกรณ์เสียงภายนอก":["No external audio device found","未找到外部音频设备","外部オーディオ機器が見つかりません","외부 오디오 장치를 찾을 수 없음"],"อุปกรณ์ Bluetooth":["Bluetooth device","蓝牙设备","Bluetooth機器","Bluetooth 장치"],"อุปกรณ์ USB":["USB device","USB 设备","USB機器","USB 장치"],"หูฟังแบบสาย":["Wired headphones","有线耳机","有線ヘッドホン","유선 헤드폰"],"เชื่อมต่อ Bluetooth":["Connect Bluetooth","连接蓝牙","Bluetoothを接続","Bluetooth 연결"],"ตรวจพบเอาต์พุต Bluetooth":["Bluetooth output detected","检测到蓝牙输出","Bluetooth出力を検出","Bluetooth 출력 감지됨"],"อุปกรณ์ USB Audio":["USB audio device","USB 音频设备","USBオーディオ機器","USB 오디오 장치"],"ตรวจพบเอาต์พุต USB":["USB output detected","检测到 USB 输出","USB出力を検出","USB 출력 감지됨"],"หูฟัง / เอาต์พุตแบบสาย":["Headphones / wired output","耳机 / 有线输出","ヘッドホン / 有線出力","헤드폰 / 유선 출력"],"ตรวจพบเอาต์พุตแบบสาย":["Wired output detected","检测到有线输出","有線出力を検出","유선 출력 감지됨"],"เอาต์พุต HDMI":["HDMI output","HDMI 输出","HDMI出力","HDMI 출력"],"ตรวจพบเอาต์พุต HDMI":["HDMI output detected","检测到 HDMI 输出","HDMI出力を検出","HDMI 출력 감지됨"],"อ่านสถานะอุปกรณ์เสียงไม่ได้":["Could not read audio device status","无法读取音频设备状态","オーディオ機器の状態を読み取れません","오디오 장치 상태를 읽을 수 없습니다"],"ลองเปิดแอปใหม่":["Try reopening the app","请尝试重新打开应用","アプリを再起動してください","앱을 다시 실행해 보세요"],"ยังไม่ได้รับอนุญาตสิทธิ์ Bluetooth":["Bluetooth permission has not been granted","尚未获得蓝牙权限","Bluetoothの許可がありません","Bluetooth 권한이 허용되지 않았습니다"],"Bluetooth ปิดอยู่หรืออุปกรณ์ไม่รองรับ":["Bluetooth is off or the device is not supported","蓝牙已关闭或设备不受支持","Bluetoothがオフか、デバイスが対応していません","Bluetooth가 꺼져 있거나 장치가 지원되지 않습니다"],"อ่านจากข้อมูลแบตเตอรี่ที่ Bluetooth รายงาน":["Read from battery information reported by Bluetooth","读取蓝牙报告的电池信息","Bluetoothが報告したバッテリー情報から読み取り","Bluetooth가 보고한 배터리 정보에서 읽음"],"อ่านระดับแบตเตอรี่จาก Android Bluetooth API":["Read battery level from the Android Bluetooth API","通过 Android Bluetooth API 读取电量","Android Bluetooth APIからバッテリー残量を読み取り","Android Bluetooth API에서 배터리 잔량 읽기"],"อุปกรณ์ไม่รายงาน / Android อ่านไม่ได้":["Device does not report / Android cannot read","设备未报告 / Android 无法读取","デバイスが報告しない / Androidで読み取れない","장치가 보고하지 않음 / Android에서 읽을 수 없음"],"อุปกรณ์เชื่อมต่อแล้ว แต่ไม่รายงานเปอร์เซ็นต์แบตเตอรี่ผ่าน Android":["Device connected, but does not report battery percentage to Android","设备已连接，但未向 Android 报告电池百分比","デバイスは接続済みですが、Androidにバッテリー残量を報告していません","장치는 연결되었지만 Android에 배터리 백분율을 보고하지 않습니다"],"ไม่พบข้อมูลแบตเตอรี่":["No battery information","无电池信息","バッテリー情報なし","배터리 정보 없음"],"ยังไม่พบหูฟังหรือลำโพง Bluetooth ที่เชื่อมต่อ":["No connected Bluetooth headphones or speaker found","未找到已连接的蓝牙耳机或扬声器","接続されたBluetoothヘッドホンまたはスピーカーが見つかりません","연결된 Bluetooth 헤드폰 또는 스피커를 찾을 수 없습니다"],"Android ไม่สามารถจับคู่ข้อมูลแบตเตอรี่กับอุปกรณ์นี้ได้":["Android cannot match battery information to this device","Android 无法将电池信息与此设备匹配","Androidはこのデバイスのバッテリー情報を照合できません","Android가 이 장치의 배터리 정보를 일치시킬 수 없습니다"],"อ่านข้อมูลแบตเตอรี่ Bluetooth ไม่สำเร็จ":["Could not read Bluetooth battery information","无法读取蓝牙电池信息","Bluetoothバッテリー情報を読み取れませんでした","Bluetooth 배터리 정보를 읽을 수 없습니다"],"อ่านระดับเสียงอุปกรณ์ไม่ได้: ":["Could not read device volume: ","无法读取设备音量：","デバイス音量を読み取れません：","장치 음량을 읽을 수 없습니다: "],"อุปกรณ์นี้ล็อกระดับเสียงไว้โดยระบบ":["The system has locked this device's volume","系统已锁定此设备的音量","このデバイスの音量はシステムによってロックされています","시스템이 이 장치의 음량을 잠갔습니다"],"ปรับระดับเสียงแล้ว":["Volume adjusted","音量已调整","音量を調整しました","음량 조정됨"],"ระบบปรับระดับเสียงเป็นขั้นตามระดับที่อุปกรณ์รองรับ":["Volume is adjusted in steps supported by the device","音量按设备支持的级别分步调整","音量はデバイスが対応する段階で調整されます","음량은 장치가 지원하는 단계별로 조정됩니다"],"ปรับระดับเสียงอุปกรณ์ไม่ได้: ":["Could not adjust device volume: ","无法调整设备音量：","デバイス音量を調整できません：","장치 음량을 조정할 수 없습니다: "]});
  Object.assign(APP_I18N, {
    "ภาพปกเพลงหรือคลิป":["ภาพปกเพลงหรือคลิป","Track or video artwork","歌曲或视频封面","曲・動画のアートワーク","곡 또는 동영상 커버"],
    "ควบคุมการเล่นสื่อ":["ควบคุมการเล่นสื่อ","Media playback controls","媒体播放控制","メディア再生コントロール","미디어 재생 제어"],
    "เพลงก่อนหน้า":["เพลงก่อนหน้า","Previous track","上一首","前の曲","이전 트랙"],
    "เล่นหรือหยุดชั่วคราว":["เล่นหรือหยุดชั่วคราว","Play or pause","播放或暂停","再生または一時停止","재생 또는 일시 정지"],
    "เล่น / หยุดชั่วคราว":["เล่น / หยุดชั่วคราว","Play / pause","播放 / 暂停","再生 / 一時停止","재생 / 일시 정지"],
    "เพลงถัดไป":["เพลงถัดไป","Next track","下一首","次の曲","다음 트랙"],
    "เปิดหรือปิดการแสดงข้อมูลเพลง":["เปิดหรือปิดการแสดงข้อมูลเพลง","Show or hide music information","显示或隐藏歌曲信息","曲情報の表示/非表示","음악 정보 표시/숨기기"],
    "หน้าฟังก์ชัน":["หน้าฟังก์ชัน","Feature page","功能页面","機能ページ","기능 페이지"],
    "เลือกจำนวนแบนด์ EQ":["เลือกจำนวนแบนด์ EQ","Select EQ band count","选择 EQ 频段数量","EQバンド数を選択","EQ 밴드 수 선택"],
    "จำนวน PARAMETRIC BANDS":["จำนวน PARAMETRIC BANDS","Number of PARAMETRIC BANDS","参数频段数量","パラメトリックバンド数","파라메트릭 밴드 수"],
    "กราฟ Parametric EQ 20 Hz ถึง 20 kHz":["กราฟ Parametric EQ 20 Hz ถึง 20 kHz","Parametric EQ graph, 20 Hz to 20 kHz","参数均衡器曲线，20 Hz 至 20 kHz","20 Hz～20 kHzのパラメトリックEQグラフ","20 Hz~20 kHz 파라메트릭 EQ 그래프"],
    "กราฟสเปกตรัมเสียงเพลงแบบเรียลไทม์":["กราฟสเปกตรัมเสียงเพลงแบบเรียลไทม์","Real-time music spectrum graph","实时音乐频谱图","リアルタイム音楽スペクトラムグラフ","실시간 음악 스펙트럼 그래프"],
    "โหมดไฟแสดงย่านเสียง":["โหมดไฟแสดงย่านเสียง","Audio spectrum lighting mode","音频频谱灯光模式","オーディオスペクトラム照明モード","오디오 스펙트럼 조명 모드"],
    "ระดับเสียงไมโครโฟน":["ระดับเสียงไมโครโฟน","Microphone level","麦克风音量","マイク音量","마이크 음량"],
    "เลือกโหมดเบส":["เลือกโหมดเบส","Select bass mode","选择低音模式","ベースモードを選択","베이스 모드 선택"],
    "จุดตัดความถี่ซับวูฟเฟอร์":["จุดตัดความถี่ซับวูฟเฟอร์","Subwoofer crossover frequency","低音炮分频频率","サブウーファーのクロスオーバー周波数","서브우퍼 크로스오버 주파수"],
    "ระดับแรงขับซับวูฟเฟอร์":["ระดับแรงขับซับวูฟเฟอร์","Subwoofer drive level","低音炮驱动电平","サブウーファー出力レベル","서브우퍼 출력 레벨"],
    "กราฟ Frequency Response":["กราฟ Frequency Response","Frequency response graph","频率响应图","周波数特性グラフ","주파수 응답 그래프"],
    "เลือกภาษาแอป":["เลือกภาษาแอป","Select app language","选择应用语言","アプリの言語を選択","앱 언어 선택"],
    "โหมดหน้าจอ":["โหมดหน้าจอ","Display mode","显示模式","画面モード","화면 모드"],
    "รูปแบบพื้นผิว":["รูปแบบพื้นผิว","Surface style","界面材质","表面スタイル","표면 스타일"],
    "ไทย":["ไทย","Thai","泰语","タイ語","태국어"],
    "สีแดง":["สีแดง","Red","红色","赤","빨강"],"แดง":["แดง","Red","红","赤","빨강"],
    "สีส้ม":["สีส้ม","Orange","橙色","オレンジ","주황색"],"ส้ม":["ส้ม","Orange","橙色","オレンジ","주황색"],
    "สีเหลือง":["สีเหลือง","Yellow","黄色","黄色","노란색"],"เหลือง":["เหลือง","Yellow","黄","黄色","노란색"],
    "สีเขียวมะนาว":["สีเขียวมะนาว","Lime green","黄绿色","ライムグリーン","라임 그린"],"เขียวมะนาว":["เขียวมะนาว","Lime","黄绿","ライム","라임"],
    "สีเขียว":["สีเขียว","Green","绿色","緑","초록색"],"เขียว":["เขียว","Green","绿","緑","초록"],
    "สีฟ้า":["สีฟ้า","Cyan","青色","シアン","청록색"],"ฟ้า":["ฟ้า","Cyan","青","シアン","청록"],
    "สีน้ำเงิน":["สีน้ำเงิน","Blue","蓝色","青","파란색"],"น้ำเงิน":["น้ำเงิน","Blue","蓝","青","파랑"],
    "สีม่วง":["สีม่วง","Purple","紫色","紫","보라색"],"ม่วง":["ม่วง","Purple","紫","紫","보라"],
    "สีม่วงชมพู":["สีม่วงชมพู","Magenta","品红色","マゼンタ","자홍색"],"ม่วงชมพู":["ม่วงชมพู","Magenta","品红","マゼンタ","마젠타"],
    "สีชมพู":["สีชมพู","Pink","粉色","ピンク","분홍색"],"ชมพู":["ชมพู","Pink","粉红","ピンク","분홍"],
    "สีขาว":["สีขาว","White","白色","白","흰색"],"ขาว":["ขาว","White","白","白","흰색"],
    "สีแดงส้ม":["สีแดงส้ม","Red-orange","橙红色","赤橙色","주황빛 빨강"],"แดงส้ม":["แดงส้ม","Red-orange","橙红","赤橙","주황빛 빨강"],
    "ขนาดและความหนาของไฟ":["ขนาดและความหนาของไฟ","Light size and thickness","灯光尺寸与粗细","ライトのサイズと太さ","조명 크기 및 두께"],
    "ผู้พัฒนาและผู้ดูแลระบบ":["ผู้พัฒนาและผู้ดูแลระบบ","Developer and administrator","开发者与管理员","開発者・管理者","개발자 및 관리자"],
    "ตัวบอกหน้าปัจจุบัน":["ตัวบอกหน้าปัจจุบัน","Current page indicator","当前页面指示器","現在のページ表示","현재 페이지 표시"],
    "ซ่อนสถานะ":["ซ่อนสถานะ","Hide status","隐藏状态","ステータスを隠す","상태 숨기기"],
    "กดเพื่อแสดงสถานะ":["กดเพื่อแสดงสถานะ","Tap to show status","点击显示状态","タップしてステータスを表示","눌러서 상태 표시"],
    "กำลังแสดงค่าปัจจุบัน":["กำลังแสดงค่าปัจจุบัน","Showing current values","正在显示当前值","現在の値を表示中","현재 값 표시 중"],
    "ซ่อนสีธีม":["ซ่อนสีธีม","Hide theme colors","隐藏主题颜色","テーマカラーを隠す","테마 색상 숨기기"]
  });
  const APP_LANG_INDEX = {th:0,en:1,zh:2,ja:3,ko:4};
  function appLocalized(entry, source) {
    if (!entry) return source || "";
    const index = APP_LANG_INDEX[appLanguage];
    if (entry.length === 4) return index === 0 ? (source || "") : (entry[index - 1] || source || "");
    return entry[index] || entry[0] || source || "";
  }
  function appText(source) { return appLocalized(APP_I18N[source], source); }
  window.thanadonTranslate = appText;
  let appLanguage = "th";
  const appOriginalText = new WeakMap();
  function translateAppTextNode(node) {
    if (!node || node.nodeType !== 3) return;
    const current = node.nodeValue || "";
    const prior = appOriginalText.get(node);
    const source = prior && current === prior.last ? prior.source : current;
    const trimmed = source.trim();
    let entry = APP_I18N[trimmed], translated = "";
    if (entry) translated = appLocalized(entry, trimmed);
    else {
      const prefix = Object.keys(APP_I18N).filter(key => (key.endsWith(" ") || key.endsWith("–")) && trimmed.startsWith(key)).sort((x,y)=>y.length-x.length)[0];
      if (prefix) {
        entry = APP_I18N[prefix];
        translated = appLocalized(entry, prefix) + trimmed.slice(prefix.length);
      }
    }
    if (!entry) { appOriginalText.set(node, {source, last:current}); return; }
    const leading = source.match(/^\s*/)?.[0] || "";
    const trailing = source.match(/\s*$/)?.[0] || "";
    for (const fragment of Object.keys(APP_I18N).filter(key => key.startsWith(" ") || key.startsWith(" •") || key.startsWith(" |"))) {
      if (translated.includes(fragment)) { const part = APP_I18N[fragment]; translated = translated.split(fragment).join(appLocalized(part, fragment)); }
    }
    const next = leading + translated + trailing;
    appOriginalText.set(node, {source, last:next});
    if (current !== next) node.nodeValue = next;
  }
  function applyAppLanguage(lang, persist = true) {
    appLanguage = APP_LANG_INDEX[lang] == null ? "th" : lang;
    document.documentElement.lang = appLanguage;
    document.querySelectorAll("#languageSettingsCard [data-i18n]").forEach(el => {
      const key = el.dataset.i18n;
      const entry = APP_I18N[key];
      if (entry) el.textContent = appLocalized(entry, key);
    });
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) translateAppTextNode(node);
    document.querySelectorAll("[placeholder],[title],[aria-label]").forEach(el => {
      ["placeholder","title","aria-label"].forEach(attr => {
        const original = el.getAttribute("data-i18n-"+attr) || el.getAttribute(attr);
        if (original && !el.hasAttribute("data-i18n-"+attr)) el.setAttribute("data-i18n-"+attr, original);
        const source = el.getAttribute("data-i18n-"+attr);
        const entry = APP_I18N[source];
        if (entry) el.setAttribute(attr, appLocalized(entry, source));
      });
    });
    const select = $("appLanguageSelect");
    if (select && select.value !== appLanguage) select.value = appLanguage;
    if (persist) { try { localStorage.setItem(APP_LANG_KEY, appLanguage); } catch (_) {} }
  }
  let appLanguageObserver = null;
  function translateAppAttribute(el, attr) {
    const dataKey = "data-i18n-" + attr;
    const source = el.getAttribute(dataKey) || el.getAttribute(attr);
    if (source && !el.hasAttribute(dataKey)) el.setAttribute(dataKey, source);
    const key = el.getAttribute(dataKey), entry = key && APP_I18N[key];
    if (entry) el.setAttribute(attr, entry[APP_LANG_INDEX[appLanguage]] || entry[0]);
  }
  function observeAppLanguageChanges() {
    if (appLanguageObserver || !document.body) return;
    appLanguageObserver = new MutationObserver(records => {
      for (const record of records) {
        if (record.type === "characterData") translateAppTextNode(record.target);
        if (record.type === "attributes" && record.target?.nodeType === 1) translateAppAttribute(record.target, record.attributeName);
        for (const added of record.addedNodes || []) {
          if (added.nodeType === 3) translateAppTextNode(added);
          else if (added.nodeType === 1) {
            const walker = document.createTreeWalker(added, NodeFilter.SHOW_TEXT);
            let child; while ((child = walker.nextNode())) translateAppTextNode(child);
            if (added.matches?.("[placeholder],[title],[aria-label]")) ["placeholder","title","aria-label"].forEach(attr=>translateAppAttribute(added,attr));
            added.querySelectorAll?.("[placeholder],[title],[aria-label]").forEach(el=>["placeholder","title","aria-label"].forEach(attr=>translateAppAttribute(el,attr)));
          }
        }
      }
    });
    appLanguageObserver.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:["placeholder","title","aria-label"]});
  }
  function setupAppLanguage() {
    let saved = "th";
    try { saved = localStorage.getItem(APP_LANG_KEY) || "th"; } catch (_) {}
    const select = $("appLanguageSelect");
    if (select) select.addEventListener("change", () => applyAppLanguage(select.value));
    applyAppLanguage(saved, false);
    // Diagnostic isolation: disable the body-wide MutationObserver temporarily.
    // Static UI text is translated on startup; dynamic text observation can be restored
    // after vertical scrolling is verified on the Android WebView.
    // observeAppLanguageChanges();
  }

  function init() {
    setupAppLanguage();
    // Bind capture controls before the rest of the UI initializes. If another
    // optional control fails during setup, internal-audio capture must remain usable.
    $("startMusicCaptureBtn")?.addEventListener("click", startPlaybackCapture);
    $("spectrumVisibilityBtn")?.addEventListener("click",()=>setSpectrumVisible(!spectrumVisible));
    $("spectrumSensitivity")?.addEventListener("input",e=>setSpectrumSensitivity(e.target.value));
    $("spectrumMeterMode")?.addEventListener("change",e=>setSpectrumMeterMode(e.target.value));
    try{setSpectrumMeterMode(localStorage.getItem("thanadon-spectrum-meter-mode")||"all");}catch(_){setSpectrumMeterMode("all");}
    try{spectrumResponseMode=localStorage.getItem("thanadon-spectrum-response-mode")==="frequency"?"frequency":"normal";}catch(_){spectrumResponseMode="normal";}
    try{setSpectrumVisible(localStorage.getItem("thanadon-spectrum-visible")!=="0");}catch(_){setSpectrumVisible(true);}
    try{setSpectrumSensitivity(localStorage.getItem("thanadon-spectrum-sensitivity")||"1.8");}catch(_){setSpectrumSensitivity(1.8);}
    $("stopMusicCaptureBtn")?.addEventListener("click", stopPlaybackCapture);
    setupMicMonitor();
    setupBluetoothBatteryMonitor();
    setupSpeakerAnalyzerTools();
    restore();updateBassProfileUI();renderThemes();renderPresets();renderBands();initParametricEq();setupInstrumentEq();
    // Wire the special animated color-mode controls and restore the saved selection.
    document.querySelectorAll("[data-special-mode]").forEach(button => {
      button.addEventListener("click", () => setSpecialMode(button.dataset.specialMode));
    });
    let savedSpecialMode = "off";
    try { savedSpecialMode = localStorage.getItem("no12-special-mode") || "off"; } catch (_) {}
    setSpecialMode(savedSpecialMode);
    $("normalSurfaceBtn")?.addEventListener("click", () => setSurfaceMode("normal"));
    $("liquidSurfaceBtn")?.addEventListener("click", () => setSurfaceMode("liquid"));
    let savedSurface = "normal";
    try { savedSurface = localStorage.getItem("no12-surface") || "normal"; } catch (_) {}
    setSurfaceMode(savedSurface);
    $("darkModeBtn")?.addEventListener("click", () => setAppearance("dark"));
    $("lightModeBtn")?.addEventListener("click", () => setAppearance("light"));
    document.querySelectorAll("[data-bands]").forEach(b=>b.addEventListener("click",()=>setMode(b.dataset.bands)));
    $("powerToggleBtn").addEventListener("click",()=>{enabled=!enabled;updatePower();applyAudioSettings();});
    $("resetEqBtn").addEventListener("click",()=>applyPreset("Flat"));
    $("saveCustomBtn").addEventListener("click",()=>{presets["กำหนดเอง"]=gains.slice();activePreset="กำหนดเอง";renderPresets();persist();notify("บันทึกค่ากำหนดเองแล้ว");});
    $("resetPeakBtn").addEventListener("click",()=>{peak=-60;maxPeak=-60;clipped=0;$("peakDbVal").textContent="-60.0 dB";$("maxPeakVal").textContent="-60.0 dB";$("clipCountLabel").textContent="Clipped: 0";});
    $("testToneBtn").addEventListener("click",toggleTone);
    $("subToggle").addEventListener("change",()=>{subEnabled=$("subToggle").checked;applyAudioSettings();syncNative();persist();renderAdjustmentStatus();});
    $("bassProfileSelect")?.addEventListener("change",e=>setBassProfile(e.target.value));
    $("bassProfileAmount")?.addEventListener("input",e=>setBassProfileAmount(e.target.value));
    wireSlider("bassBoostSlider","bassBoostVal",dbText);wireSlider("midBoostSlider","midBoostVal",dbText);wireSlider("trebleBoostSlider","trebleBoostVal",dbText);
    wireSlider("preampSlider","preampVal",dbText);wireSlider("masterGainSlider","masterGainVal",dbText);wireSlider("masterBoostSlider","masterBoostVal",dbText);
    wireSlider("balanceSlider","balanceVal",v=>v===0?"กลาง (0%)":(v<0?"ซ้าย ":"ขว ")+Math.abs(v)+"%");
    wireSlider("deviceVolSlider","deviceVolVal",v=>v+"%");wireSlider("subCutoffSlider","subCutoffVal",v=>v+" Hz");wireSlider("subGainSlider","subGainVal",v=>"+"+Number(v).toFixed(1)+" dB");
    ["bassBoostSlider","midBoostSlider","trebleBoostSlider","preampSlider","masterGainSlider","masterBoostSlider","subCutoffSlider","subGainSlider"].forEach(id=>$(id).addEventListener("input",applyAudioSettings));
    $("balanceSlider").addEventListener("input",applyAudioSettings);
    $("deviceVolSlider").addEventListener("input",async()=>{const plugin=getPlugin();if(!plugin?.setDeviceVolume)return;try{const result=await plugin.setDeviceVolume({percent:Number($("deviceVolSlider").value)});if(result?.fixedVolume){$("deviceVolSlider").disabled=true;$("deviceVolVal").textContent="ล็อกโดยระบบ";}else if(result?.success===false){$("deviceVolVal").textContent=result.detail||"ปรับไม่ได้";}else if(Number.isFinite(result?.percent)){$("deviceVolSlider").value=String(result.percent);$("deviceVolVal").textContent=result.percent+"%";}}catch(err){$("deviceVolVal").textContent="ปรับไม่ได้";notify("ปรับระดับเสียงไม่ได้: "+String(err?.message||err));console.warn("[No12] Device volume update failed",err);}});
    refreshDeviceVolume();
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

    setupAudioOutputMonitor();
    setupBeatLightControls();
    setupNowPlaying();
    updatePower();applyAudioSettings();renderAdjustmentStatus();
    if(!getPlugin()) $("sessionStatusText").textContent="Thanadon DSP • EQ ใช้กับเสียงทดสอบภายในแอป";
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();


  // Premium rotary UI: original range inputs remain the single source of truth.
  function installRotaryControls() {
    const format=(input)=>{
      const v=Number(input.value),min=Number(input.min||0),max=Number(input.max||100),id=input.id||"";
      if(id.includes("Sensitivity"))return v.toFixed(1)+"x";
      if(id.includes("Amount")||id.includes("micGain"))return Math.round(v)+"%";
      if(id.toLowerCase().includes("freq")||id.includes("subCutoff"))return Math.round(v)+" Hz";
      if(id.toLowerCase().includes("balance"))return Math.round(v);
      return (v>0?"+":"")+(Number.isInteger(v)?v.toFixed(0):v.toFixed(1))+((min<0||max<=20)?" dB":"");
    };
    const labelFor=input=>{
      const col=input.closest(".band-col");if(col)return col.querySelector(".band-freq")?.textContent.trim()||"EQ";
      const item=input.closest(".ctrl-item");return item?.querySelector(".ctrl-name")?.textContent.trim()||input.getAttribute("aria-label")||input.id||"ปรับเสียง";
    };
    const build=input=>{
      if(input.dataset.rotaryMounted==="1"||input.disabled)return;
      const band=input.closest(".band-col"),item=input.closest(".ctrl-item"),peq=input.closest(".peq-control");if(!band&&!item&&!peq)return;
      if(input.id==="spectrumSensitivity"||input.id==="bluetoothBatterySlider")return;
      input.dataset.rotaryMounted="1";input.classList.add("rotary-source");if(band)band.classList.add("has-rotary");if(item)item.classList.add("has-rotary");
      const min=Number(input.min||0),max=Number(input.max||100),step=Number(input.step)||1;
      const root=document.createElement("div");root.className="rotary-control";
      const dial=document.createElement("div");dial.className="rotary-dial";dial.tabIndex=0;dial.setAttribute("role","slider");dial.setAttribute("aria-label",labelFor(input));
      const ticks=document.createElement("div");ticks.className="rotary-ticks";
      for(let n=0;n<=30;n++){const t=document.createElement("i");if(n%5===0)t.className="major";t.style.transform="rotate("+(-135+n*9)+"deg)";ticks.appendChild(t);}
      const indicator=document.createElement("span");indicator.className="rotary-indicator";
      const number=document.createElement("span");number.className="rotary-number";dial.append(ticks,indicator,number);
      const caption=document.createElement("div");caption.className="rotary-caption";caption.textContent=labelFor(input);
      const exact=document.createElement("input");exact.type="number";exact.className="rotary-exact";exact.setAttribute("aria-label","ใส่ค่าที่ต้องการ "+labelFor(input));exact.min=String(min);exact.max=String(max);exact.step=String(step);exact.inputMode="decimal";
      const range=document.createElement("div");range.className="rotary-range";const lo=document.createElement("span"),hi=document.createElement("span");lo.textContent=min;hi.textContent=max;range.append(lo,hi);root.append(dial,exact,caption,range);
      const wrap=input.closest(".v-slider-wrap");if(wrap){wrap.insertAdjacentElement("afterend",root);wrap.style.display="none";}else input.insertAdjacentElement("afterend",root);
      const sync=()=>{
        const p=Math.max(0,Math.min(1,(Number(input.value)-min)/(max-min||1)));
        root.style.setProperty("--rotary-p",p);indicator.style.transform="rotate("+(-135+p*270)+"deg)";
        number.textContent=format(input);exact.value=input.value;
        dial.setAttribute("aria-valuemin",min);dial.setAttribute("aria-valuemax",max);dial.setAttribute("aria-valuenow",input.value);
      };
      input.addEventListener("input",sync);input.addEventListener("change",sync);sync();
      const applyValue=raw=>{
        if(!Number.isFinite(raw))return;
        const bounded=Math.max(min,Math.min(max,raw));
        const stepped=min+Math.round((bounded-min)/step)*step;
        const precision=(String(step).split(".")[1]||"").length;
        const clean=Number(stepped.toFixed(Math.min(precision+2,6)));
        if(String(clean)===input.value){sync();return;}
        input.value=String(clean);input.dispatchEvent(new Event("input",{bubbles:true}));input.dispatchEvent(new Event("change",{bubbles:true}));
      };
      exact.addEventListener("change",()=>applyValue(Number(exact.value)));
      exact.addEventListener("keydown",ev=>{if(ev.key==="Enter"){ev.preventDefault();applyValue(Number(exact.value));exact.blur();}});
      exact.addEventListener("blur",()=>{if(exact.value==="")sync();else applyValue(Number(exact.value));});
      let activePointer=null,startY=0,startX=0,startValue=0,gestureMode=null;
      dial.addEventListener("pointerdown",ev=>{
        if(ev.pointerType==="mouse"&&ev.button!==0)return;
        activePointer=ev.pointerId;startY=ev.clientY;startX=ev.clientX;startValue=Number(input.value);gestureMode=null;
        // Do not capture or cancel here: let Android WebView recognize horizontal swipes.
      });
      dial.addEventListener("pointermove",ev=>{
        if(activePointer===null||ev.pointerId!==activePointer||gestureMode==="scroll")return;
        const dx=ev.clientX-startX,dy=ev.clientY-startY;
        if(gestureMode===null){
          if(Math.max(Math.abs(dx),Math.abs(dy))<8)return;
          if(Math.abs(dy)>=Math.abs(dx)){
            // Let the browser handle vertical page scrolling from the dial area.
            gestureMode="scroll";
            return;
          }
          // Horizontal drag adjusts the rotary value; vertical movement scrolls the page.
          gestureMode="value";
          try{dial.setPointerCapture(ev.pointerId);}catch(_){}
          dial.classList.add("is-dragging");
        }
        if(gestureMode==="value"){
          // Vertical drag adjusts the value; horizontal gestures remain native scrolls.
          applyValue(startValue+(dx/140)*(max-min));
          ev.preventDefault();
        }
      });
      const finish=ev=>{
        if(activePointer===null||ev.pointerId!==activePointer)return;
        const dx=ev.clientX-startX,dy=ev.clientY-startY;
        if(gestureMode===null&&Math.hypot(dx,dy)<=8){
          // Tap position around the dial selects the corresponding value on the 270° arc.
          const rect=dial.getBoundingClientRect(),cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
          const angle=Math.atan2(ev.clientX-cx,cy-ev.clientY)*180/Math.PI;
          const progress=Math.max(0,Math.min(1,(angle+135)/270));
          applyValue(min+progress*(max-min));
        }
        activePointer=null;gestureMode=null;dial.classList.remove("is-dragging");
        try{if(dial.hasPointerCapture?.(ev.pointerId))dial.releasePointerCapture(ev.pointerId);}catch(_){}
      };
      dial.addEventListener("pointerup",finish);dial.addEventListener("pointercancel",ev=>{if(activePointer===ev.pointerId){activePointer=null;gestureMode=null;dial.classList.remove("is-dragging");}});
      dial.addEventListener("lostpointercapture",()=>{activePointer=null;gestureMode=null;dial.classList.remove("is-dragging");});
      dial.addEventListener("keydown",ev=>{
        let v=Number(input.value);if(ev.key==="ArrowUp"||ev.key==="ArrowRight")v+=step;else if(ev.key==="ArrowDown"||ev.key==="ArrowLeft")v-=step;else if(ev.key==="Home")v=min;else if(ev.key==="End")v=max;else return;
        ev.preventDefault();applyValue(v);
      });
    };
    const scan=node=>{if(node.matches?.('input[type="range"]'))build(node);node.querySelectorAll?.('input[type="range"]').forEach(build);};
    scan(document);new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(node=>{if(node.nodeType===1)scan(node);}))).observe(document.body,{childList:true,subtree:true});
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",installRotaryControls,{once:true});else installRotaryControls();

})();
