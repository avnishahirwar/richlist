(()=> {
  const search=document.getElementById("location-search");
  const type=document.getElementById("location-type");
  const status=document.getElementById("location-status");
  const count=document.getElementById("location-result-count");
  const empty=document.getElementById("location-empty");
  const cards=[...document.querySelectorAll(".geo-card")];
  const hindi=document.documentElement.lang.toLowerCase().startsWith("hi");
  const normalize=value=>String(value||"").toLocaleLowerCase().trim();
  function filter() {
    const query=normalize(search?.value);
    let visible=0;
    cards.forEach(card=>{
      const matchesQuery=!query||normalize(card.dataset.search+" "+card.textContent).includes(query);
      const matchesType=!type||type.value==="all"||card.dataset.type===type.value;
      const matchesStatus=!status||status.value==="all"||card.dataset.status===status.value;
      const show=matchesQuery&&matchesType&&matchesStatus;
      card.hidden=!show;
      if(show)visible++;
    });
    if(count) { const label=count.dataset.label||(hindi?"स्थान":"locations"); count.textContent=visible+" / "+cards.length+" "+label; }
    if(empty) empty.hidden=visible!==0;
  }
  search?.addEventListener("input",filter);
  type?.addEventListener("change",filter);
  status?.addEventListener("change",filter);
  const toggle=document.querySelector(".menu-toggle");
  const nav=document.getElementById("location-nav");
  if(toggle&&nav){
    const setMenuOpen=open=>{
      toggle.setAttribute("aria-expanded",String(open));
      toggle.setAttribute("aria-label",open?"Close navigation":"Open navigation");
      toggle.textContent=open?"×":"☰";
      nav.classList.toggle("open",open);
    };
    toggle.addEventListener("click",()=>setMenuOpen(toggle.getAttribute("aria-expanded")!=="true"));
    document.addEventListener("keydown",event=>{if(event.key==="Escape")setMenuOpen(false);});
    document.addEventListener("click",event=>{
      if(toggle.getAttribute("aria-expanded")==="true"&&!toggle.contains(event.target)&&!nav.contains(event.target))setMenuOpen(false);
    });
    window.addEventListener("scroll",()=>setMenuOpen(false),{passive:true});
  }
  filter();
})();