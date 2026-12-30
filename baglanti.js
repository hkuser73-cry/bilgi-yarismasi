// Üç oyunun ortak bağlantısı: herkes üç sunucuya birden bağlanır.
// Biri erişilemezse diğerlerinden devam edilir.
(function(){
const SUNUCULAR=['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt','wss://test.mosquitto.org:8081/mqtt'];
const ben=Math.random().toString(36).slice(2,10),son={};
let sira=0,aktif=null,gizlendi=0;
window.Baglanti=function(konular,hazir,mesaj,koptu){
  let liste=[],bitti=false;
  function al(t,b){
    let m;try{m=JSON.parse(b)}catch(e){return}
    if(m&&m._s){ // aynı mesaj üç sunucudan gelir: ilkini al, eskileri at
      const k=t+m._s;if(son[k]>=m._n)return;son[k]=m._n;
      delete m._s;delete m._n;
    }
    mesaj(t,JSON.stringify(m));
  }
  function kapat(){liste.forEach(c=>{c.removeAllListeners();c.on('error',()=>{});c.end(true)});liste=[];}
  function ac(){
    kapat();
    liste=(window.BAGLANTI_SUNUCULARI||SUNUCULAR).map(url=>{
      const c=mqtt.connect(url,{clientId:'byar_'+ben+'_'+Math.random().toString(36).slice(2,8),clean:true,connectTimeout:6000,reconnectPeriod:2000,keepalive:20,reschedulePings:false});
      c.on('connect',()=>c.subscribe(konular,{qos:1},e=>{if(!e&&!bitti)hazir(api);}));
      c.on('message',(t,p)=>al(t,p.toString()));
      c.on('error',()=>{});
      c.on('close',()=>{if(!bitti&&!api.connected&&koptu)koptu();});
      return c;
    });
  }
  const api={
    get connected(){return liste.some(c=>c.connected)},
    publish(t,veri,ayar,cb){
      const m=JSON.parse(veri);m._s=ben;m._n=++sira;
      const s=JSON.stringify(m),acik=liste.filter(c=>c.connected);
      let kalan=acik.length,oldu=false;
      if(!kalan&&cb)cb(new Error('Bağlantı yok'));
      acik.forEach(c=>c.publish(t,s,ayar,e=>{if(!e)oldu=true;if(!--kalan&&cb)cb(oldu?null:e);}));
    },
    subscribe(t,o,cb){if(cb)cb(null)}, // konular bağlanırken dinlenir
    removeAllListeners(){},
    end(){bitti=true;kapat();if(aktif===api)aktif=null;},
    yenile:ac
  };
  aktif=api;ac();return api;
};
// Başka uygulamadan dönünce veya internet geri gelince hemen yeniden bağlan
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)gizlendi=Date.now();
  else if(aktif&&gizlendi&&Date.now()-gizlendi>3000)aktif.yenile();
});
addEventListener('online',()=>{if(aktif)aktif.yenile();});
})();

// Yenilenen sayfa aynı oyuncu sayılsın
window.Kimlik=function(oda){
  const yeni=Math.random().toString(36).slice(2,10);
  try{const k='byar-id-'+oda,e=localStorage.getItem(k);if(e)return e;localStorage.setItem(k,yeni);}catch(e){}
  return yeni;
};
// Katılanlarda: oda sahibinden ses kesilirse uyar
(function(){
  let son=0,kutu=null;
  window.SahipSes=bitti=>{son=bitti?0:Date.now();if(kutu&&bitti!==undefined){kutu.remove();kutu=null;}};
  setInterval(()=>{
    const gecen=son?Date.now()-son:0;
    if(gecen<8000){if(kutu){kutu.remove();kutu=null;}return;}
    if(!kutu){kutu=document.createElement('div');kutu.style.cssText='position:fixed;left:12px;right:12px;bottom:12px;max-width:420px;margin:auto;padding:14px;border-radius:12px;background:#3a2230;border:1px solid #ff9b9b;color:#fff;text-align:center;z-index:100';kutu.innerHTML='<div>⚠️ Oda sahibinin bağlantısı koptu, bekleniyor…</div><a href="index.html" style="display:none;color:#fff;margin-top:8px">🏠 Ana Menü</a>';document.body.appendChild(kutu);}
    if(gecen>25000)kutu.querySelector('a').style.display='block';
  },1000);
})();
// Oyun sırasında ekran kendiliğinden kapanmasın (destekleyen telefonlarda)
(function(){
  let iste=false,kilit=null,bekliyor=false;
  async function al(){
    if(!iste||kilit||bekliyor||document.hidden||!navigator.wakeLock)return;
    bekliyor=true;
    try{kilit=await navigator.wakeLock.request('screen');kilit.addEventListener('release',()=>{kilit=null;});if(!iste)kilit.release();}catch(e){}
    bekliyor=false;
  }
  window.EkranAcik=v=>{iste=v;if(v)al();else if(kilit){kilit.release().catch(()=>{});kilit=null;}};
  document.addEventListener('visibilitychange',al);
})();

// Çıkan / dönen oyuncu duyurusu (oda sahibi hazırlar, herkes görür)
(function(){
  let durum={},d=null,n=0,zaman=0,gorulen=0,onceki=Date.now(),kutu=null,sil;
  window.Takip=(liste,oyunda)=>{
    const yeni=[];
    liste.forEach(([k,ad,burada])=>{if(oyunda&&k in durum&&durum[k]!==burada)yeni.push(ad+(burada?' oyuna geri döndü':' oyundan ayrıldı'));durum[k]=burada;});
    if(yeni.length){d={n:Date.now()+(++n),t:(d&&Date.now()-zaman<3000?d.t+' · ':'')+yeni.join(' · ')};zaman=Date.now();}
    return d&&Date.now()-zaman<5000?d:undefined;
  };
  window.Duyuru=x=>{
    if(!x||x.n===gorulen)return;gorulen=x.n;
    if(!kutu){kutu=document.createElement('div');kutu.style.cssText='position:fixed;left:12px;right:12px;top:52px;max-width:420px;margin:auto;padding:12px;border-radius:12px;background:#232a47;border:1px solid #ffd700;color:#fff;text-align:center;z-index:101';document.body.appendChild(kutu);}
    kutu.textContent='📢 '+x.t;const gitti=x.t.includes('ayrıldı');kutu.style.background=gitti?'#c62828':'#2e7d32';kutu.style.borderColor=gitti?'#ff8a80':'#a5d6a7';kutu.hidden=false;clearTimeout(sil);sil=setTimeout(()=>kutu.hidden=true,4000);
  };
  // oda sahibinin telefonu uyuduysa herkesi "çıktı" sayma
  window.Uyandim=()=>{const g=Date.now()-onceki>4000;onceki=Date.now();return g;};
})();
// Son girilen oda: "Oyuna Geri Dön" için
window.SonOda={
  kaydet(oyun,kod,ad){try{localStorage.setItem('byar-son-'+oyun,JSON.stringify({kod,ad,t:Date.now()}))}catch(e){}},
  al(oyun){try{const o=JSON.parse(localStorage.getItem('byar-son-'+oyun));return o&&Date.now()-o.t<7200000?o:null}catch(e){return null}},
  sil(oyun){try{localStorage.removeItem('byar-son-'+oyun)}catch(e){}}
};
