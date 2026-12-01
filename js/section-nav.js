/* Sticky section rail: marks the link for whichever section is currently in view.
   Progressive enhancement - the links are plain anchors and work without this file. */
(function(){
"use strict";
var links=[].slice.call(document.querySelectorAll(".railnav a[data-sec]"));
if(!links.length) return;
var byId={}, secs=[];
links.forEach(function(a){
  var el=document.getElementById(a.dataset.sec);
  if(el){ byId[a.dataset.sec]=a; secs.push(el); }
});
function mark(id){ links.forEach(function(a){ a.setAttribute("aria-current", a.dataset.sec===id?"true":"false"); }); }
if(!("IntersectionObserver" in window)){ mark(secs[0]&&secs[0].id); return; }
var seen={};
var io=new IntersectionObserver(function(entries){
  entries.forEach(function(e){ seen[e.target.id]=e.isIntersecting?e.intersectionRatio:0; });
  // the section nearest the top of the viewport that is still visible wins
  var best=null, bestTop=Infinity;
  secs.forEach(function(s){
    if(!seen[s.id]) return;
    var t=s.getBoundingClientRect().top;
    if(t<innerHeight*0.6 && Math.abs(t)<bestTop){ bestTop=Math.abs(t); best=s.id; }
  });
  if(best) mark(best);
},{rootMargin:"-10% 0px -55% 0px",threshold:[0,0.15,0.5,1]});
secs.forEach(function(s){ io.observe(s); });
mark(secs[0].id);

/* Journey line: chapters are stops on one line. The solid part runs from the first stop to where
   you are, interpolated between chapter tops; stops you have passed are marked "done". On narrow
   screens (no rail) the same progress is a thin line under the top bar (--sp, 0..1). */
(function(){
  var ol=document.querySelector(".railnav ol"), lis=[].slice.call(document.querySelectorAll(".railnav li"));
  var root=document.documentElement, ticking=false;
  function nodeY(li){ var o=li.getBoundingClientRect().top-ol.getBoundingClientRect().top; return o+13; }   // center of the stop's ring
  function update(){
    ticking=false;
    var max=root.scrollHeight-innerHeight;
    root.style.setProperty("--sp",max>0?Math.min(1,Math.max(0,scrollY/max)).toFixed(4):0);
    if(!ol||!secs.length||ol.offsetParent===null) return;
    var ys=lis.map(nodeY), tops=secs.map(function(s){ return s.getBoundingClientRect().top+scrollY; });
    var last=secs[secs.length-1], endTop=last.getBoundingClientRect().bottom+scrollY;
    var ref=scrollY+innerHeight*0.4, y=ys[0], i;
    ol.style.setProperty("--t0",ys[0]+"px"); ol.style.setProperty("--th",(ys[ys.length-1]-ys[0])+"px");
    for(i=0;i<secs.length;i++){
      var a=tops[i], b=i+1<secs.length?tops[i+1]:endTop;
      if(ref>=a){ var f=Math.min(1,(ref-a)/Math.max(1,b-a)); y=ys[i]+(i+1<ys.length?f*(ys[i+1]-ys[i]):0); }
      lis[i].classList.toggle("done",ref>=a);
    }
    ol.style.setProperty("--fill",Math.max(0,y-ys[0])+"px");
  }
  function req(){ if(!ticking){ ticking=true; requestAnimationFrame(update); } }
  addEventListener("scroll",req,{passive:true}); addEventListener("resize",req);
  if(document.fonts&&document.fonts.ready) document.fonts.ready.then(req);
  update();
})();
})();
