const screens = ['Dashboard', 'Inventory', 'Add cards', 'Trades', 'Deck builder', 'Settings', 'Scan review', 'Shared inventory', 'League', 'Administration'];
const paths = ['dashboard','inventory','imports','trades','decks_deck','settings'];
const groups = ['Dashboard','Inventory','Inventory','Trades','Decks','Settings','Inventory','Public','Commander League','Administration'];
const captions = ['Collection overview','Cards','Methods','New proposal','Mosslight Garden','Sharing','Scan batch','Morgan','Autumn league','Service health'];
const titles = ['My collection','Inventory','Add cards','New trade','Mosslight Garden','Settings'];
const $ = id => document.getElementById(id);
const wrap = (cls,body) => '<div class="'+cls+'">'+body+'</div>';
const span = (cls,body) => '<span class="'+cls+'">'+body+'</span>';
const tabs = (xs,i=0) => wrap('tabs',xs.map((x,j)=>span('tab '+(i===j?'on':''),x)).join(''));
const primary = s => span('primary',s);
const button = s => span('btn',s);
const link = s => span('link',s);
const sub = s => wrap('sub',s);
const section = (name,body) => wrap('cluster','<h2>'+name+'</h2>'+body);
const heading = (title,action='')=>wrap('title','<h1>'+title+'</h1>'+action);
const row = (name,end) => wrap('row',wrap('',name)+wrap('',end));
const palette=[['#184b48','#6da78a','#d9cb93','#123c38'],['#344f70','#84a4bb','#e1bf8e','#283f5c'],['#5a463f','#c39075','#efd2a1','#4a3634']];
function art(i=0){
 const [sky,hill,sun,near]=palette[i%3];
 const trees=Array.from({length:13},(_,k)=>{const x=k*19+(i*9)%17,y=47+Math.abs(Math.sin(k+i))*27;return '<path fill="'+near+'" d="M'+x+' 101v-'+(100-y)+'l-6 12h4l-7 13h6l-7 10h10v12z"/>'}).join('');
 return '<svg aria-hidden="true" class="art" viewBox="0 0 230 100" preserveAspectRatio="xMidYMid slice"><rect width="230" height="100" fill="'+sky+'"/><circle cx="'+(172-i*40)+'" cy="34" r="19" fill="'+sun+'"/><path d="M0 73L41 40l36 23 46-37 56 40 27-14 40 25v35H0" fill="'+hill+'"/><path d="M0 81q46-23 83-5t77-12 80 7v30H0" fill="'+near+'"/>'+trees+'</svg>';
}
const cards=[['Sol Ring','Commander · #252','Vault 3 / 0','2','$2.16'],['Island','Foundations · #279','Vault 3 / 1','12','$0.12'],['Lightning Bolt','Masters 25 · #141','Trade binder / Red','3','$1.40'],['Forest','Foundations · #281','Vault 3 / 2','9','$0.10']];
const item=(i,meta)=>wrap('item',wrap('thumb',art(i))+wrap('','<b>'+cards[i][0]+'</b><small>'+meta+'</small>'));
const dashboard=()=>heading('My collection',button('+ Add cards'))+wrap('banner',wrap('','<small>Scan batch · Vault 3</small><h2>8 cards to review</h2>'+primary('Resume review →'))+art(0))+section('Collection at a glance',wrap('grid three stats',[['12,408','Copies'],['1,672','Printings'],['24','Locations']].map(([n,s])=>wrap('panel',wrap('num',n)+'<small>'+s+'</small>')).join('')))+section('Recent activity',row('12 copies added to Vault 3', 'Today')+row('Trade proposal from Alex','Yesterday'));
const inventory=()=>heading('Inventory',primary('+ Add cards'))+tabs(['Cards','Locations','Collector','Pricing'])+wrap('tools',wrap('search','⌕ &nbsp; Search cards')+button('Filters')+button('View options'))+wrap('cluster',wrap('line','<b>4 printings</b>'+span('label','Table · By name'))+wrap('table',wrap('tr th','<span>Card</span><span>Location</span><span>Copies</span><span>Unit price</span>')+cards.map((r,i)=>wrap('tr',wrap('',item(i,r[1]+'<span class="mobilemeta">'+r[2]+'</span>'))+span('',r[2])+span('',r[3])+span('',r[4]))).join('')));
const add=()=>heading('Add cards')+tabs(['Add cards','Export','History'])+wrap('grid three',[['Scan cards','Feed a stack into your scanner.','Set up scan →'],['Add one card','Find the printing and choose its box.','Find card →'],['Import a file','Preview cards from a CSV file.','Choose file →']].map((r,i)=>wrap('panel method',art(i)+wrap('','<h2>'+r[0]+'</h2>'+sub(r[1])+link(r[2])))).join(''))+section('In progress',wrap('panel line',wrap('','<b>Vault 3 scan</b><small style="display:block">8 of 36 cards need review</small>')+link('Resume →')));
const trade=()=>heading('New trade')+tabs(['Proposal','Active trades','History'])+wrap('line',wrap('','<small>Trade partner</small><h2>Alex Rivera</h2>')+button('Change partner'))+wrap('cluster grid',[['You give',0,'2 copies'],['You receive',2,'1 copy']].map(([t,i,n])=>wrap('panel stack','<h2>'+t+'</h2>'+wrap('row',item(i,cards[i][1])+span('tag',n))+link('+ Add cards'))).join(''))+wrap('footer',primary('Review proposal →'));
const deck=()=>heading('Mosslight Garden',primary('+ Add card'))+tabs(['Builder','Analysis','Sample hands','Playtest'])+wrap('grid',wrap('panel stack',wrap('plate',art(0))+'<h2>Commander deck</h2>'+row('Main deck','99 cards')+row('Commander','1 card'))+wrap('panel stack','<h2>Deck composition</h2>'+[['Creatures',32],['Lands',36],['Other spells',32]].map(([s,n])=>row(s,'<b>'+n+'</b>')).join('')))+section('Main deck',wrap('tools',wrap('search','⌕ &nbsp; Find a card in this deck')+button('Filters'))+['Sol Ring','Cultivate','Rampant Growth'].map((s,i)=>wrap('compactrow','<b>1</b><span>'+s+'</span><small>'+['Artifact','Sorcery','Sorcery'][i]+'</small>')).join(''));
const settings=()=>wrap('mobilemeta back','← Settings')+heading('Sharing')+wrap('split',wrap('side',['Appearance','Notifications','Sharing','Collection rules','Connections'].map(s=>wrap(s==='Sharing'?'on':'',s)).join(''))+wrap('stack',wrap('panel stack','<h2>Public inventory</h2>'+row('Default visibility',button('Private ▾'))+sub('Boxes marked public can still be shared.')+row('Public collection link',link('Preview ↗'))+primary('Save sharing settings'))+wrap('panel stack','<h2>Public wishlist</h2>'+row('Shared categories','2 of 4')+link('Edit categories →'))));
const scan=()=>heading('Review scan')+wrap('line',span('tag','Needs review')+span('label','Card 8 of 36 · Vault 3 / 0'))+wrap('cluster grid scans',[['Your scan',0],['Selected printing',0]].map(([t,i])=>wrap('panel stack','<h2>'+t+'</h2>'+wrap('scancard',art(i))+'<b>Sol Ring</b>'+sub('Commander · #252'))).join(''))+wrap('cluster tools',button('Previous')+button('Other printings')+primary('Confirm and continue →'));
const shared=()=>heading('Morgan’s cards',span('tag','Public inventory'))+tabs(['Inventory','Wishlist'])+wrap('tools',wrap('search','⌕ &nbsp; Search shared cards')+button('Filters'))+section('Available copies',cards.slice(0,3).map((c,i)=>row(item(i,c[2]),span('tag',c[3]+' copies'))).join(''));
const league=()=>heading('Autumn league')+tabs(['Overview','Decks','Statistics'])+wrap('banner',wrap('','<small>November round</small><h2>Round 3</h2>'+primary('Open my deck →'))+art(1))+section('Standings',['Alex Rivera','Morgan','Sam Lee'].map((n,i)=>wrap('compactrow','<b>'+(i+1)+'</b><span>'+n+'</span><b>'+[9,7,6][i]+' points</b>')).join(''));
const admin=()=>heading('Service health',span('tag','Admin mode'))+tabs(['Overview','Users','Backups','Delivery'])+wrap('panel stack','<h2>Delivery needs attention</h2>'+sub('2 email deliveries failed. Last attempt at 10:14.')+primary('Inspect failed deliveries →'))+section('Services',row('Card catalog',span('tag','Up to date'))+row('Pricing worker',span('tag','Running'))+row('Last backup','Today, 02:00'))+section('Diagnostics',button('View service details'));
const content=[dashboard,inventory,add,trade,deck,settings,scan,shared,league,admin];
function draw(){
 const i=$('screen').selectedIndex; $('compare').disabled=i>=paths.length;if($('compare').disabled)$('compare').selectedIndex=0;const before=$('compare').selectedIndex===1, phone=$('size').selectedIndex===1;
 $('frame').className='frame'+(phone?' phone':'')+(before?' show-before':'');
 $('app').className='app'+($('theme').selectedIndex?' light':'');$('theme').disabled=before;
 if(i<paths.length)$('before').src='current/'+(phone?'390':'1366')+'-_'+paths[i]+'.png';
 document.querySelector('.avatar').textContent=i===7?'Log in':i===9?'Admin · Morgan':'Morgan ▾';
 $('crumb').textContent=groups[i]+' / '+captions[i];
 $('nav').innerHTML=(i===7?['Public','Shared decks']:['Dashboard','Inventory','Decks','Wishlist','Trades','Public','Commander League']).map(s=>span(s===groups[i]?'selected':'',s)).join('');
 $('page').innerHTML=content[i]();
}
$('screen').innerHTML=screens.map(s=>'<option>'+s+'</option>').join('');
const q=new URLSearchParams(location.search);
for(const [id,key] of [['screen','screen'],['size','width'],['theme','theme'],['compare','compare']]){const value=q.get(key);if(value&&[...$(id).options].some(o=>o.value===value))$(id).value=value;$(id).addEventListener('change',draw);}
draw();
