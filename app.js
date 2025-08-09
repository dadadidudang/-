
(() => {
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const S = (k,v) => localStorage.setItem(k, JSON.stringify(v));
  const G = (k,d=[]) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } };

  const state = {
    theme: localStorage.getItem('jn.theme') || 'mint',
    todos: G('jn.todos'),
    shop: G('jn.shop'),
    recipes: G('jn.recipes', demoRecipes()),
    notes: G('jn.notes')
  };

  // Theme
  function applyTheme(){
    document.documentElement.classList.remove('coral','lilac');
    if(state.theme!=='mint') document.documentElement.classList.add(state.theme);
    $('#themeSelect').value = state.theme;
    localStorage.setItem('jn.theme', state.theme);
  }
  $('#themeSelect').addEventListener('change', e=>{
    state.theme = e.target.value; applyTheme();
  });
  applyTheme();

  // Router (tabs)
  const view = $('#view');
  const tabs = $$('.tabbar button');
  tabs.forEach(b=>b.addEventListener('click', ()=>{ tabs.forEach(x=>x.classList.remove('active')); b.classList.add('active'); render(b.dataset.tab);}));
  render('home');

  function render(tab){
    if(tab==='home') return renderHome();
    if(tab==='shop') return renderShop();
    if(tab==='recipes') return renderRecipes();
    if(tab==='notes') return renderNotes();
  }

  // ---------- Home ----------
  function renderHome(){
    view.innerHTML = $('#homeTpl').innerHTML;
    const today = new Date();
    $('#todayDate').textContent = today.toLocaleDateString('ko-KR', {weekday:'long', year:'numeric', month:'long', day:'numeric'});

    const dessert = localStorage.getItem('jn.todayDessert') || '';
    $('#todayDessert').value = dessert;
    $('#todayDessert').addEventListener('input', e=> localStorage.setItem('jn.todayDessert', e.target.value));

    // Today todos (not completed)
    const todayTodos = state.todos.filter(t=>!t.done && isToday(t.date));
    const ul = $('#todayTodoList');
    if(!todayTodos.length){
      ul.innerHTML = '<li class="card">오늘 할 일이 없어요. 상단에서 추가해보세요!</li>';
    } else {
      todayTodos.forEach(t=> ul.appendChild(todoItem(t, true)));
    }

    // Progress
    const total = state.todos.filter(t=>isToday(t.date)).length;
    const done = state.todos.filter(t=>isToday(t.date) && t.done).length;
    $('#homeProgress').style.width = (total? Math.round(done/total*100) : 0) + '%';

    // Add quick todo
    $('#addTodo').addEventListener('click', ()=>{
      const title = $('#todoInput').value.trim(); if(!title) return;
      const cat = $('#todoCat').value;
      const t = { id: crypto.randomUUID(), title, cat, done:false, date: today.toISOString().slice(0,10) };
      state.todos.unshift(t); S('jn.todos', state.todos); renderHome();
    });
  }
  function todoItem(t, compact=false){
    const li = document.createElement('li'); li.className='card';
    li.innerHTML = `
      <div class="row between">
        <div class="row" style="flex:1">
          <input type="checkbox" ${t.done?'checked':''} style="width:22px;height:22px">
          <div style="margin-left:8px">
            <div><b>${escapeHtml(t.title)}</b></div>
            <div class="tag">${escapeHtml(t.cat)} · ${t.date||''}</div>
          </div>
        </div>
        ${compact?'':'<button class="ghost del">삭제</button>'}
      </div>
    `;
    const cb = li.querySelector('input[type=checkbox]');
    cb.addEventListener('change', ()=>{
      t.done = cb.checked; S('jn.todos', state.todos); renderHome();
    });
    li.querySelector('.del')?.addEventListener('click', ()=>{
      state.todos = state.todos.filter(x=>x.id!==t.id); S('jn.todos', state.todos); renderHome();
    });
    return li;
  }
  function isToday(iso){
    const d = iso || new Date().toISOString().slice(0,10);
    return d === new Date().toISOString().slice(0,10);
  }

  // ---------- Shop ----------
  function renderShop(){
    view.innerHTML = $('#shopTpl').innerHTML;
    const ul = $('#shopList');

    function draw(){
      ul.innerHTML='';
      if(!state.shop.length){ ul.innerHTML='<li class="card">재료를 추가해보세요.</li>'; return; }
      state.shop.forEach(item=>{
        const li=document.createElement('li'); li.className='card';
        li.innerHTML=`<div class="row between">
            <div class="row"><input type="checkbox" ${item.done?'checked':''}>
            <div style="margin-left:8px">${escapeHtml(item.name)}</div></div>
            <button class="ghost del">삭제</button>
          </div>`;
        const cb=li.querySelector('input[type=checkbox]');
        cb.addEventListener('change',()=>{ item.done=cb.checked; S('jn.shop', state.shop); draw(); });
        li.querySelector('.del').addEventListener('click',()=>{ state.shop=state.shop.filter(x=>x.id!==item.id); S('jn.shop', state.shop); draw(); });
        ul.appendChild(li);
      });
    }
    draw();

    $('#addShop').addEventListener('click',()=>{
      const v=$('#shopInput').value.trim(); if(!v) return;
      state.shop.unshift({id:crypto.randomUUID(), name:v, done:false});
      S('jn.shop', state.shop); $('#shopInput').value=''; draw();
    });
    $('#clearBought').addEventListener('click',()=>{
      state.shop = state.shop.filter(i=>!i.done); S('jn.shop', state.shop); draw();
    });

    // backup
    $('#shopExport').addEventListener('click',()=>blobDownload(JSON.stringify(state.shop,null,2),'shopping-list.json'));
    $('#shopImport').addEventListener('change',e=>fileToJSON(e, (arr)=>{ if(Array.isArray(arr)){ state.shop=arr; S('jn.shop',arr); draw(); } }));
  }

  // ---------- Recipes ----------
  function renderRecipes(){
    view.innerHTML = $('#recipesTpl').innerHTML;
    const ul = $('#recipeList');
    const search = $('#recipeSearch'); const sortSel=$('#recipeSort'); const chips=$('#tagChips');

    function draw(){
      const q=(search.value||'').toLowerCase();
      let arr = state.recipes.filter(r=>{
        const hay=[r.title,r.summary,(r.ingredients||[]).join(' '),(r.tags||[]).join(' ')].join(' ').toLowerCase();
        return hay.includes(q);
      });
      if(sortSel.value==='title') arr.sort((a,b)=> (a.title||'').localeCompare(b.title||''));
      if(sortSel.value==='timeUp') arr.sort((a,b)=> (a.time||1e9)-(b.time||1e9));
      if(sortSel.value==='timeDown') arr.sort((a,b)=> (b.time||-1)-(a.time||-1));
      if(sortSel.value==='updated') arr.sort((a,b)=> (b.updatedAt||0)-(a.updatedAt||0));

      ul.innerHTML='';
      if(!arr.length){ ul.innerHTML='<li class="card">레시피가 없어요. 새 레시피를 만들어보세요!</li>'; }
      arr.forEach(r=>ul.appendChild(recipeCard(r)));

      // tags
      const set=new Set(); state.recipes.forEach(r=>(r.tags||[]).forEach(t=>set.add(t)));
      chips.innerHTML=''; Array.from(set).sort().forEach(t=>{
        const b=document.createElement('button'); b.className='tag'; b.textContent='#'+t;
        b.addEventListener('click',()=>{search.value=t; draw();}); chips.appendChild(b);
      });
    }
    draw();

    $('#newRecipe').addEventListener('click',()=>openRecipe());
    search.addEventListener('input',draw);
    sortSel.addEventListener('change',draw);

    // backup
    $('#recipeExport').addEventListener('click',()=>blobDownload(JSON.stringify(state.recipes,null,2),'recipes.json'));
    $('#recipeImport').addEventListener('change',e=>fileToJSON(e,(arr)=>{ if(Array.isArray(arr)){ state.recipes=arr; S('jn.recipes',arr); draw(); } }));

    function recipeCard(r){
      const li=document.createElement('li'); li.className='card';
      li.innerHTML=`
        <div class="row between">
          <div>
            <div><b>${escapeHtml(r.title||'(제목 없음)')}</b></div>
            <div class="muted">${escapeHtml(r.summary||'')}</div>
            <div class="row" style="gap:6px;margin-top:6px">
              <span class="tag">⏱ ${r.time||'-'}분</span>
              <span class="tag">🍽 ${escapeHtml(r.yield||'-')}</span>
              ${(r.tags||[]).map(t=>`<span class="tag">#${escapeHtml(t)}</span>`).join('')}
            </div>
          </div>
          <div class="row">
            <button class="ghost edit">수정</button>
            <button class="ghost del">삭제</button>
          </div>
        </div>
        <details style="margin-top:8px">
          <summary>단계별 보기</summary>
          <div style="display:grid;gap:10px;margin-top:8px">
            <div>
              <h4>재료</h4>
              <ul>${(r.ingredients||[]).map(i=>`<li>${escapeHtml(i)}</li>`).join('')}</ul>
            </div>
            <div>
              <h4>만드는 과정</h4>
              <ol>${(r.steps||[]).map(s=>`<li>${escapeHtml(s)}</li>`).join('')}</ol>
            </div>
          </div>
        </details>
      `;
      li.querySelector('.edit').addEventListener('click',()=>openRecipe(r));
      li.querySelector('.del').addEventListener('click',()=>{ if(confirm('삭제할까요?')){ state.recipes=state.recipes.filter(x=>x.id!==r.id); S('jn.recipes',state.recipes); draw(); } });
      return li;
    }

    function openRecipe(r=null){
      const dlg = $('#recipeDialog'); const f = $('#recipeForm'); dlg.showModal();
      f.reset(); $('#dlgTitle').textContent = r? '레시피 수정':'새 레시피';
      if(r){
        f.title.value=r.title||''; f.summary.value=r.summary||''; f.time.value=r.time||''; f.yield.value=r.yield||'';
        f.tags.value=(r.tags||[]).join(', ');
        f.ingredients.value=(r.ingredients||[]).join('\n');
        f.steps.value=(r.steps||[]).join('\n');
        f.dataset.id=r.id;
      }else{ delete f.dataset.id; }
      $('#saveRecipe').onclick = () => {
        const data = {
          title: f.title.value.trim(),
          summary: f.summary.value.trim(),
          time: f.time.value? Number(f.time.value) : null,
          yield: f.yield.value.trim(),
          tags: f.tags.value.split(',').map(s=>s.trim()).filter(Boolean),
          ingredients: f.ingredients.value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean),
          steps: f.steps.value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean),
          updatedAt: Date.now()
        };
        if(!data.title){ alert('제목은 필수!'); return; }
        if(f.dataset.id){
          const i = state.recipes.findIndex(x=>x.id===f.dataset.id);
          if(i>-1){ data.id = state.recipes[i].id; state.recipes[i] = {...state.recipes[i], ...data}; }
        }else{
          data.id = crypto.randomUUID(); data.createdAt=Date.now(); state.recipes.unshift(data);
        }
        S('jn.recipes', state.recipes); dlg.close(); draw();
      };
    }
  }

  // ---------- Notes ----------
  function renderNotes(){
    view.innerHTML = $('#notesTpl').innerHTML;
    const ul = $('#noteList'); const search=$('#noteSearch');
    function draw(){
      const q=(search.value||'').toLowerCase();
      const arr = state.notes.filter(n=> (n.text||'').toLowerCase().includes(q) || (n.tags||[]).join(' ').toLowerCase().includes(q) );
      ul.innerHTML='';
      if(!arr.length){ ul.innerHTML='<li class="card">메모가 없어요.</li>'; return; }
      arr.forEach(n=>{
        const li=document.createElement('li'); li.className='card';
        li.innerHTML=`
          <div class="row between">
            <div><b>${new Date(n.createdAt).toLocaleString('ko-KR')}</b> · ${(n.tags||[]).map(t=>'#'+t).join(' ')}</div>
            <button class="ghost del">삭제</button>
          </div>
          <div style="margin-top:6px;white-space:pre-wrap">${escapeHtml(n.text||'')}</div>
          ${n.image? `<img class="note-img" src="${n.image}" alt="메모 이미지">` : ''}
        `;
        li.querySelector('.del').addEventListener('click',()=>{ state.notes = state.notes.filter(x=>x.id!==n.id); S('jn.notes',state.notes); draw(); });
        ul.appendChild(li);
      });
    }
    draw();

    // add
    $('#addNote').addEventListener('click',()=>{
      const text=$('#noteInput').value.trim(); const tags=$('#noteTags').value.split(',').map(s=>s.trim()).filter(Boolean);
      const imgInput = $('#noteImage'); const file = imgInput.files?.[0];
      if(!text && !file){ alert('내용 또는 이미지를 넣어주세요'); return; }
      const push = (imageData=null)=>{
        state.notes.unshift({id:crypto.randomUUID(), text, tags, image:imageData, createdAt:Date.now()});
        S('jn.notes', state.notes); $('#noteInput').value=''; $('#noteTags').value=''; imgInput.value=''; draw();
      };
      if(file){
        const reader=new FileReader(); reader.onload=()=>push(reader.result); reader.readAsDataURL(file);
      } else push();
    });

    // backup
    $('#noteExport').addEventListener('click',()=>blobDownload(JSON.stringify(state.notes,null,2),'notes.json'));
    $('#noteImport').addEventListener('change',e=>fileToJSON(e,(arr)=>{ if(Array.isArray(arr)){ state.notes=arr; S('jn.notes',arr); draw(); } }));

    search.addEventListener('input',draw);
  }

  // ---------- Utils ----------
  function blobDownload(text, filename){
    const ua=navigator.userAgent||'';
    const isIOS=/iPhone|iPad|iPod/.test(ua);
    const isSafari=/Safari/.test(ua)&&!/CriOS|FxiOS|EdgiOS/.test(ua);
    const isWebView=isIOS && !isSafari;
    if(isWebView && navigator.clipboard){
      navigator.clipboard.writeText(text).then(()=> alert('복사 완료! 메모/파일에 붙여넣으세요.'));
      return;
    }
    const blob=new Blob([text],{type:'application/json'});
    const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=filename; a.click(); URL.revokeObjectURL(url);
  }
  function fileToJSON(e,cb){
    const f=e.target.files?.[0]; if(!f) return; const r=new FileReader(); r.onload=()=>{ try{ cb(JSON.parse(r.result)); }catch{ alert('JSON 형식 오류'); } }; r.readAsText(f); e.target.value='';
  }
  function escapeHtml(s=''){ return s.replace(/[&<>"']/g, m=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m])); }

  function demoRecipes(){ return [{
    id: crypto.randomUUID(),
    title: '레몬 마들렌',
    summary: '상큼한 레몬 향의 구움과자',
    time: 25, yield: '12개', tags:['구움과자','프랑스'],
    ingredients:['무염버터 120g','설탕 100g','계란 2개','박력분 120g','베이킹파우더 3g','레몬 제스트'],
    steps:['버터를 녹여 식힌다','계란+설탕 섞기','가루류 체쳐 넣기','녹인 버터와 제스트 넣어 혼합','냉장 휴지 30분','190°C 10~12분 굽기'],
    updatedAt: Date.now(), createdAt: Date.now()
  }];}
})();
