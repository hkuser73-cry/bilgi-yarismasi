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
