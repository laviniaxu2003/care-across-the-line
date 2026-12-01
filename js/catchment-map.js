/* VIEW D: the state map and its panel.
   Bands run from a home state (where women live) to the clinic state holding the nearest open clinic for some of its
   counties (county assignments added up by state, July 2026). Width is linear in women aged 15-44. Open ring = home
   state, solid disc with a cross = clinic state; both sit at state centres of the same schematic curves and mark no
   real place. Colour: Lemon (--origin, home state) and Indigo (--dest, clinic state), with a deeper
   Indigo (--path) for the bands. Selecting a state shows every connection into and out of it. The earlier
   animated trace along a connection was removed: nothing on this map moves except the fade between selections.
   Everything is modelled from county distances, not observed trips. */
window.CATL = window.CATL || {};
window.CATL.catchmentMap = function(D, sel){
"use strict";
var ns=window.CATL;
var W=960, H=600;
if(typeof topojson==="undefined"||!D.topo) return ns.fail(sel,"map geometry unavailable");
var C=D.head.catchment, MINW=C.overview_min_women;

var byAbbr={}, byName={};
D.recv.forEach(function(r){ byAbbr[r.abbr]=r; byName[r.name]=r; });
var states=topojson.feature(D.topo, D.topo.objects.states);
states.features=states.features.filter(function(f){ return byName[f.properties.name]; }); // 50 states + DC
var proj=d3.geoAlbersUsa().fitSize([W-30,H-40],states);
var path=d3.geoPath(proj);
var cen={};
states.features.forEach(function(f){
  var r=byName[f.properties.name], c=path.centroid(f);
  if(c&&!isNaN(c[0])) cen[r.abbr]=c;
});
// small nudges where the polygon centroid falls awkwardly (schematic positions only)
var NUDGE={FL:[22,10],LA:[-10,-4],MI:[16,24],KY:[6,4],ID:[0,30],VA:[8,4]};
Object.keys(NUDGE).forEach(function(k){ if(cen[k]) cen[k]=[cen[k][0]+NUDGE[k][0],cen[k][1]+NUDGE[k][1]]; });
var cross=D.flows.filter(function(f){ return f.out_of_state===1; });
var missing=cross.filter(function(f){ return !cen[f.origin_abbr]||!cen[f.dest_abbr]; });
if(missing.length) console.warn("links without a centroid",missing);
/* Editorial overview rule, stated on the page: the six largest single connections by
   women aged 15-44. They carry more than half of everyone whose nearest clinic is out
   of state. Nothing is discarded - selecting a state draws all of its connections, and
   "Show all connections" draws all 100. */
var TOPN=6;
var ranked=cross.slice().sort(function(a,b){return b.women_15_44-a.women_15_44;});
var overview=ranked.slice(0,TOPN);
var overviewShare=d3.sum(overview,function(d){return d.women_15_44;})/
                   (d3.sum(cross,function(d){return d.women_15_44;})||1)*100;
var FEATURED=["TX","TN","LA"];

var maxW=d3.max(cross,function(d){return d.women_15_44;});
var wScale=d3.scaleLinear().domain([0,maxW]).range([0,15]);   // linear: width proportional to women
var MINPX=1;
function wpx(v){ return Math.max(MINPX,wScale(v)); }

var root=document.querySelector(sel);
root.innerHTML="";
var svg=d3.select(root).append("svg").attr("viewBox","0 0 "+W+" "+H).attr("role","img")
  .attr("aria-labelledby","map-title map-desc");
svg.append("title").attr("id","map-title").text("Cross-state nearest-clinic catchment map");
var desc=svg.append("desc").attr("id","map-desc");
var g=svg.append("g").attr("transform","translate(15,10)");
var shapes=g.append("g").selectAll("path").data(states.features).join("path")
  .attr("d",path).attr("stroke","var(--chart-bg)").attr("stroke-width",1).style("cursor","pointer");
var linkG=g.append("g");
var circG=g.append("g");
var labG=g.append("g");
// DC is too small to click on the map: a labelled marker stands in for it
var dcc=cen.DC;
var dcG=g.append("g").style("cursor","pointer");
if(dcc){
  dcG.append("line").attr("x1",dcc[0]).attr("y1",dcc[1]).attr("x2",dcc[0]+34).attr("y2",dcc[1]+30)
    .attr("stroke","var(--ink-3)");
  dcG.append("circle").attr("cx",dcc[0]).attr("cy",dcc[1]).attr("r",4).attr("fill","var(--ink)");
  dcG.append("text").attr("x",dcc[0]+37).attr("y",dcc[1]+40).attr("font-size",14).attr("fill","var(--ink)")
    .attr("paint-order","stroke").attr("stroke","var(--chart-bg)").attr("stroke-width",3).text("DC");
  dcG.append("rect").attr("x",dcc[0]-8).attr("y",dcc[1]-8).attr("width",72).attr("height",58).attr("fill","transparent");
}


var selected=null;      // null = editorial overview
var showAll=false;      // true = every one of the 100 cross-state connections
var threadState=null;   // the state the "your county" selection chose
var reduce=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
var FADE=reduce?0:420;

/* "your county": the band from its state to the state of its nearest clinic, or null */
function threadInfo(){
  var r=ns.countyRow(ns.county); if(!r) return null;
  var dest=r.nearest_provider_state, same=dest!=null&&dest===r.state_abbr;
  return {row:r, dest:dest, same:same, cross:dest!=null&&!same&&!!byAbbr[dest]};
}
/* the county's arrow shows only when no state is selected or the selected state is the county's own */
function threadOn(t){ return !!(t&&t.cross&&(!selected||selected===threadState)); }
function hot(d){ var t=threadInfo(); return !!(threadOn(t)&&d.origin_abbr===t.row.state_abbr&&d.dest_abbr===t.dest); }
function touches(d){ return selected && (d.origin_abbr===selected || d.dest_abbr===selected); }
function linksOf(a){ return cross.filter(function(d){return d.origin_abbr===a;})
  .sort(function(x,y){return y.women_15_44-x.women_15_44;}); }

/* A line from origin to destination with an arrowhead at the destination end,
   sized off the stroke but never below a legible minimum and always rotated to
   the path tangent. The taper it replaces encoded direction only by shape, which
   read the wrong way round for some people. Width stays linear in women 15-44. */
function flow(d){
  var a=cen[d.origin_abbr], b=cen[d.dest_abbr], w=wpx(d.women_15_44);
  var c=[(a[0]+b[0])/2-(b[1]-a[1])*0.17, (a[1]+b[1])/2+(b[0]-a[0])*0.17];
  var tx=b[0]-c[0], ty=b[1]-c[1], tl=Math.hypot(tx,ty)||1; tx/=tl; ty/=tl;
  var hd=Math.max(12,w*2.0), half=Math.max(6.5,w*1.1), gap=9;
  var tip=[b[0]-tx*gap, b[1]-ty*gap];
  var base=[tip[0]-tx*hd, tip[1]-ty*hd];
  return {
    line:"M"+a[0]+","+a[1]+"Q"+c[0]+","+c[1]+" "+base[0]+","+base[1],
    head:"M"+tip[0]+","+tip[1]+
         "L"+(base[0]-ty*half)+","+(base[1]+tx*half)+
         "L"+(base[0]+ty*half)+","+(base[1]-tx*half)+"Z",
    w:w };
}
function shownLinks(){
  var set={}, out=[];
  function add(d){ var k=d.origin_abbr+">"+d.dest_abbr; if(set[k]) return; set[k]=1; out.push(d); }
  if(showAll) cross.forEach(add);
  else if(selected) linksOf(selected).forEach(add);
  else overview.forEach(add);
  if(selected) cross.filter(touches).forEach(add);
  cross.filter(hot).forEach(add);
  return out.filter(function(d){ return cen[d.origin_abbr]&&cen[d.dest_abbr]; })
            .sort(function(a,b){ return b.women_15_44-a.women_15_44; })
            .map(function(d){ return Object.assign({},d,flow(d)); })
            // two arrows can land on the same state; label it once, on the largest
            .map(function(d,i,arr){ d.showLab=!arr.slice(0,i).some(function(p){return p.dest_abbr===d.dest_abbr;}); return d; });
}
var hoverKey=null;   // "ORIGIN>DEST" of the band being previewed from the panel list, or null
function keyOf(d){ return d.origin_abbr+">"+d.dest_abbr; }
function bandOpacity(d){
  if(hoverKey) return keyOf(d)===hoverKey?0.98:0.14;
  if(hot(d)) return 0.95;
  if(!selected) return 0.62;
  return touches(d)?0.88:0.06;
}
function drawLinks(){
  var data=shownLinks();
  var sel=linkG.selectAll("g.lk").data(data,function(d){return d.origin_abbr+">"+d.dest_abbr;});
  sel.exit().transition().duration(FADE).style("opacity",0).remove();
  var en=sel.enter().append("g").attr("class","lk").style("opacity",0);
  en.append("path").attr("class","ln").attr("fill","none").attr("stroke-linecap","round");
  en.append("path").attr("class","cl");   // dashed centre line on the wide bands: the same road language as the hero and Visualization 1
  en.append("path").attr("class","hd");
  var all=en.merge(sel);
  all.select(".ln").attr("d",function(d){return d.line;})
    .attr("stroke","var(--path)").attr("stroke-width",function(d){return d.w;});
  all.select(".cl").attr("d",function(d){return d.line;}).attr("fill","none").attr("stroke","var(--chart-bg)")
    .attr("stroke-width",1.3).attr("stroke-dasharray","6 5").attr("pointer-events","none")
    .attr("display",function(d){return d.w>=6?null:"none";});
  all.select(".hd").attr("d",function(d){return d.head;}).attr("fill","var(--path)");
  all.transition().duration(FADE).style("opacity",1);
  all.select(".ln").transition().duration(FADE).attr("stroke-opacity",bandOpacity);
  all.select(".cl").transition().duration(FADE).attr("stroke-opacity",function(d){return bandOpacity(d)>0.3?0.85:0;});
  all.select(".hd").transition().duration(FADE).attr("fill-opacity",bandOpacity);
  all.on("mousemove",function(e,d){
      ns.tip(e,"<div class='t'>"+d.origin_state+" → "+d.dest_state+"</div>"+ns.fmt(d.women_15_44)+
        " women aged 15–44 live in "+d.origin_state+" ("+d.counties+" "+(d.counties===1?"county":"counties")+
        ") and their nearest open clinic is in "+d.dest_state+"<br><span class='k'>modelled from distance, not observed trips</span>");
    }).on("mouseleave",ns.hideTip)
    .on("click",function(e,d){ e.stopPropagation(); if(selected!==d.origin_abbr) select(d.origin_abbr); });
  all.order();
  return data;
}

/* role of each state, independent of what is selected */
function role(r){
  if(r.clinics_jul2026===0) return "none";
  if(r.incoming_women>0)    return "serves";
  return "other";
}
/* Every state on the map is one of three things, and the legend says exactly this:
   a home state (Lemon, women live here), a clinic state (Indigo, their nearest clinic is
   here), or neither. Roles are taken from the connections currently drawn, so the
   colours can never disagree with the arrows. */
function roleOf(abbr,drawn){
  if(selected){
    var sends=cross.some(function(x){return x.origin_abbr===selected;}), gets=cross.some(function(x){return x.dest_abbr===selected;});
    if(abbr===selected) return sends||!gets?"origin":"dest";
    if(cross.some(function(x){return x.origin_abbr===selected&&x.dest_abbr===abbr;})) return "dest";     // a clinic state for the selected state's women
    if(cross.some(function(x){return x.origin_abbr===abbr&&x.dest_abbr===selected;})) return "origin";   // a home state whose women come to the selected state
    return "none";
  }
  for(var i=0;i<drawn.length;i++){
    if(drawn[i].origin_abbr===abbr) return "origin";
    if(drawn[i].dest_abbr===abbr) return "dest";
  }
  return "none";
}
var ROLEC={origin:"var(--origin)", dest:"var(--dest)", none:"var(--neutral)"};
function fillFor(f,drawn){
  var r=byName[f.properties.name], k=roleOf(r.abbr,drawn);
  // inactive states stay visible as geography (a clear tint and a visible border), not nearly erased
  var op=k==="origin"?(selected?0.95:0.85):
         k==="dest"  ?(selected?0.66:0.52):0.3;
  return [ROLEC[k],op];
}
/* Endpoint symbols, so direction reads without the legend: an open ring with a dot is a home state (women live here);
   a solid disc with a cross is a clinic state (the nearest open clinic is here). A state that is both gets the disc inside the ring.
   They sit at the state centres of the same schematic lines, not at any real place. */
function markers(drawn){
  var homes={}, clinics={};
  drawn.forEach(function(d){ if(bandOpacity(d)<=0.3) return; homes[d.origin_abbr]=1; clinics[d.dest_abbr]=1; });
  Object.keys(homes).concat(Object.keys(clinics)).filter(function(a,i,arr){return arr.indexOf(a)===i;}).forEach(function(a){
    var c=cen[a]; if(!c) return;
    var m=circG.append("g").attr("transform","translate("+c[0]+","+c[1]+")").attr("pointer-events","none");
    if(homes[a]){
      // a Lemon disc with an Ink edge (and an Ink dot when alone): pale Lemon needs the edge to read on the map
      m.append("circle").attr("r",clinics[a]?14:8.5).attr("fill","var(--origin)").attr("stroke","var(--ink)").attr("stroke-width",clinics[a]?2:2.2);
      if(!clinics[a]) m.append("circle").attr("r",2.6).attr("fill","var(--ink)");
    }
    if(clinics[a]){
      m.append("circle").attr("r",9).attr("fill","var(--dest)").attr("stroke","var(--chart-bg)").attr("stroke-width",2);
      m.append("path").attr("d","M-4.2,0H4.2M0,-4.2V4.2").attr("stroke","var(--chart-bg)").attr("stroke-width",2.4).attr("stroke-linecap","round");
    }
    var isSel=a===selected;
    labG.raise();
    labG.append("text").attr("x",c[0]).attr("y",c[1]+(clinics[a]||homes[a]?25:0)).attr("text-anchor","middle")
      .attr("font-size",isSel?14:12).attr("font-weight",600).attr("fill","var(--ink)").attr("paint-order","stroke")
      .attr("stroke","var(--chart-bg)").attr("stroke-width",3.5).attr("pointer-events","none")
      .text(isSel?byAbbr[a].name:a);
  });
}

function render(){
  var drawn=shownLinks();
  shapes.transition().duration(FADE)
    .attr("fill",function(f){return fillFor(f,drawn)[0];})
    .attr("fill-opacity",function(f){return fillFor(f,drawn)[1];});
  // "the line": the selected home state is outlined solid; the clinic states on the other side of it are outlined dashed
  var side=function(f){ var k=roleOf(byName[f.properties.name].abbr,drawn); return selected&&k==="dest"; };
  shapes.attr("stroke",function(f){ return byName[f.properties.name].abbr===selected||side(f)?"var(--ink)":"var(--chart-bg)"; })
    .attr("stroke-width",function(f){ return byName[f.properties.name].abbr===selected?2.2:side(f)?1.3:1; })
    .attr("stroke-dasharray",function(f){ return side(f)&&byName[f.properties.name].abbr!==selected?"4 3":null; });
  shapes.filter(function(f){var a=byName[f.properties.name].abbr;return a===selected||side(f);}).raise();
  circG.selectAll("*").remove(); labG.selectAll("*").remove();
  var shown=drawLinks();
  markers(shown);
  // The per-clinic circles and their floating labels are gone from the main view:
  // they competed with the arrows and were hard to read over the fills. The same
  // figure is still one line down in each state's detail disclosure.

  note();
  chips();
  profile();
  desc.text(document.getElementById("catch-note").textContent);
}

/* one short line under the map, never a paragraph */
function note(){
  var el=document.getElementById("catch-note"); if(!el) return;
  var t=threadInfo(), extra="";
  if(threadOn(t)) extra=" <b>"+t.row.label+"</b>&rsquo;s nearest clinic is in "+byAbbr[t.dest].name+".";
  else if(t&&t.same) extra=" <b>"+t.row.label+"</b>&rsquo;s nearest clinic is in its own state.";
  if(showAll) el.innerHTML="All <b>"+C.cross_links+"</b> cross-state connections."+extra+
    " <button type='button' class='linkish' id='catch-top'>Show the six largest</button>";
  else if(selected) el.innerHTML="<b>"+byAbbr[selected].name+"</b>: every connection into or out of it, including the smallest."+extra;
  else el.innerHTML="National overview: the <b>six largest</b> of "+C.cross_links+" connections, carrying "+overviewShare.toFixed(0)+
    "% of the women whose nearest clinic is in another state."+extra+
    " <button type='button' class='linkish' id='catch-all'>Show all "+C.cross_links+"</button>";
  var a=document.getElementById("catch-all"); if(a) a.onclick=function(){ showAll=true; select(null); };
  var b=document.getElementById("catch-top"); if(b) b.onclick=function(){ showAll=false; render(); };
}
function chips(){
  d3.selectAll(".pick .chip[data-state]").attr("aria-pressed",function(){
    return this.dataset.state===selected?"true":"false"; });
  var rb=document.getElementById("catch-reset");
  if(rb) rb.disabled=!selected&&!showAll;
}

/* ---------------- the panel ---------------- */
/* Two words, used everywhere (map, legend, tooltips, panel): a HOME state is where women live; a CLINIC state is the state
   holding their nearest open clinic. Everything is modelled from county distances, never observed trips. The population is
   always women aged 15-44, the group the source tables report. */
var HOME_GLYPH="<svg class='gl' viewBox='0 0 20 20' width='18' height='18' aria-hidden='true'><circle cx='10' cy='10' r='7.5' fill='var(--origin)' stroke='var(--ink)' stroke-width='1.8'/><circle cx='10' cy='10' r='2.2' fill='var(--ink)'/></svg>";
var CLINIC_GLYPH="<svg class='gl' viewBox='0 0 20 20' width='18' height='18' aria-hidden='true'><circle cx='10' cy='10' r='8.5' fill='var(--dest)'/><path d='M6,10H14M10,6V14' stroke='var(--chart-bg)' stroke-width='2.2' stroke-linecap='round'/></svg>";
/* A list of connections, one row each: state, county count, women aged 15-44, and a thin bar on the same scale as the
   band widths. Hovering or focusing a row previews its band on the map; clicking selects that state. Past LIST_MAX the
   rest goes into a disclosure so a busy state does not stretch the panel past the map beside it. */
var LIST_MAX=3;
function connItems(links,keyField,mode,max){
  return links.map(function(d){
    var name=d[keyField+"_state"];
    return "<li><button type='button' data-mode='"+mode+"' data-o='"+d.origin_abbr+"' data-d='"+d.dest_abbr+"'>"+
      "<span class='d'>"+name+"</span><span class='c'>"+d.counties+" "+(d.counties===1?"county":"counties")+"</span>"+
      "<span class='n'>"+ns.M(d.women_15_44)+"</span>"+
      "<span class='bar'><i style='width:"+Math.max(3,d.women_15_44/max*100)+"%'></i></span></button></li>";
  }).join("");
}
function connList(links,keyField,label,mode){
  if(!links.length) return "";
  var max=links[0].women_15_44, rest=links.slice(LIST_MAX);
  return "<p class='lead'>"+label+"</p><ol class='dests'>"+connItems(links.slice(0,LIST_MAX),keyField,mode,max)+"</ol>"+
    (rest.length?"<details class='more'><summary>"+rest.length+" more</summary>"+
      "<ol class='dests'>"+connItems(rest,keyField,mode,max)+"</ol></details>":"");
}
function profile(){
  var el=document.getElementById("catch-profile"); if(!el) return;
  var h="";
  if(!selected){
    // the national figure is already stated above the map; here, the clinic states that draw the most women from elsewhere
    var topR=D.recv.slice().sort(function(a,b){return b.incoming_women-a.incoming_women;}).slice(0,4), t0=topR[0];
    var mx=t0?t0.incoming_women:1;
    h+="<p class='lead'>"+CLINIC_GLYPH+"Most women from other states</p>"+
      "<div class='statrow'><span class='big-n'>"+ns.M(t0.incoming_women)+"</span>"+
      "<span class='sub'>women aged 15&ndash;44 from "+t0.incoming_origin_states+" other states live nearest to a clinic in "+t0.name+"</span></div>"+
      "<ol class='dests'>"+topR.slice(1).map(function(d){ return "<li><button type='button' data-sel='"+d.abbr+"'>"+
        "<span class='d'>"+d.name+"</span><span class='c'>"+d.incoming_origin_states+" states</span><span class='n'>"+ns.M(d.incoming_women)+"</span>"+
        "<span class='bar'><i style='width:"+Math.max(3,d.incoming_women/mx*100)+"%'></i></span></button></li>"; }).join("")+
      "</ol><p class='hint'>Click a state to see who crosses into and out of it.</p>";
  } else {
    var r=byAbbr[selected], known=r.in_source_tables===1;
    var out=r.outgoing_women||0, inn=r.incoming_women||0;
    var ins=cross.filter(function(d){return d.dest_abbr===selected;}).sort(function(a,b){return b.women_15_44-a.women_15_44;});
    var share=r.resident_women>0?Math.round(100*out/r.resident_women):null;
    /* Two roles, each a label, a figure beside its caption, and a short list. A state can hold both; the labels
       carry the distinction. Everything else is in the disclosure below. */
    h+="<div class='ph'><h4>"+r.name+"</h4><button type='button' class='linkish back' id='catch-back'>&larr; National overview</button></div>"+
       "<div class='stat'><div class='lab'>"+HOME_GLYPH+"Nearest clinic is elsewhere</div>"+
       "<div class='statrow'><span class='big-n'>"+(out>0?ns.M(out):"None")+"</span>"+
       "<span class='sub'>"+(out>0?"women aged 15&ndash;44"+(share!=null?", "+share+"% of those living here":""):"women aged 15&ndash;44 live here with a nearest clinic in another state")+"</span></div>"+
       connList(linksOf(selected),"dest","Nearest clinics are in","out")+"</div>"+
       "<div class='stat'><div class='lab'>"+CLINIC_GLYPH+"Nearest clinic is here</div>"+
       "<div class='statrow'><span class='big-n'>"+(inn>0?ns.M(inn):"None")+"</span>"+
       "<span class='sub'>"+(inn>0?"women aged 15&ndash;44 from "+r.incoming_origin_states+" other state"+(r.incoming_origin_states===1?"":"s")
         :(known&&r.clinics_jul2026===0?"no clinic is open here":"women from other states live nearest to a clinic here"))+"</span></div>"+
       connList(ins,"origin","They live in","in")+"</div>";
    h+="<details class='more'><summary>All figures for "+r.name+"</summary><table>"+
      row("Open clinics",known?(r.clinics_jul2026+" <span style='color:var(--ink-3)'>(May 2022: "+r.clinics_may2022+")</span>"):"not available")+
      row("Women aged 15&ndash;44 living here",ns.fmt(r.resident_women||0))+
      row("Of them, nearest clinic is here",ns.fmt(r.retained_women))+
      row("Women aged 15&ndash;44 from other states, nearest clinic here",ns.fmt(r.incoming_women)+
        (r.incoming_origin_states?" <span style='color:var(--ink-3)'>("+r.incoming_origin_states+" state"+(r.incoming_origin_states===1?"":"s")+")</span>":""))+
      row("All women aged 15&ndash;44 with their nearest clinic here",ns.fmt(r.assigned_women||0))+
      row("Per open clinic",r.assigned_per_clinic!=null?ns.fmt(Math.round(r.assigned_per_clinic)):"not available")+
      "</table></details>";
  }
  el.innerHTML=h;
  var bk=document.getElementById("catch-back"); if(bk) bk.onclick=function(){ showAll=false; selected=null; render(); };
  el.querySelectorAll("ol.dests button[data-d]").forEach(function(b){
    b.onclick=function(){ select(b.dataset.mode==="in"?b.dataset.o:b.dataset.d); };
    var on=function(){ setHover(b.dataset.o+">"+b.dataset.d); }, off=function(){ setHover(null); };
    b.onmouseenter=on; b.onfocus=on; b.onmouseleave=off; b.onblur=off;
  });
  el.querySelectorAll("ol.dests button[data-sel]").forEach(function(b){
    b.onclick=function(){ select(b.dataset.sel); };
  });
}
/* preview one band from the panel list: the others fade, the symbols follow */
function setHover(k){
  hoverKey=k;
  var data=linkG.selectAll("g.lk").data();
  linkG.selectAll("g.lk").select(".ln").attr("stroke-opacity",bandOpacity);
  linkG.selectAll("g.lk").select(".hd").attr("fill-opacity",bandOpacity);
  linkG.selectAll("g.lk").select(".cl").attr("stroke-opacity",function(d){return bandOpacity(d)>0.3?0.85:0;});
  circG.selectAll("*").remove(); labG.selectAll("*").remove();
  markers(data);
}
function row(k,v){ return "<tr><td>"+k+"</td><td>"+v+"</td></tr>"; }

/* ---------------- selection ---------------- */
function select(abbr){
  selected=(abbr===selected?null:abbr)||null;
  render();
}
ns.onCounty(function(f){
  var r=ns.countyRow(f);
  if(r&&byAbbr[r.state_abbr]){ threadState=r.state_abbr; selected=r.state_abbr; render(); }
  else { if(threadState&&selected===threadState) selected=null; threadState=null; render(); }
});
d3.select("#catch-reset").on("click",function(){ showAll=false; selected=null; render(); });
d3.selectAll(".pick .chip[data-state]").on("click",function(){ select(this.dataset.state); });
shapes.on("click",function(e,f){ select(byName[f.properties.name].abbr); })
  .on("mousemove",function(e,f){
    var r=byName[f.properties.name];
    ns.tip(e,"<div class='t'>"+r.name+"</div>"+
      "<span class='k'>open clinics, Jul 2026</span> "+ns.na(r.clinics_jul2026)+"<br>"+
      "<span class='k'>women aged 15–44 here, nearest clinic here</span> "+ns.M(r.retained_women)+"<br>"+
      "<span class='k'>women aged 15–44 from other states, nearest clinic here</span> "+ns.M(r.incoming_women)+"<br>"+
      "<span class='k'>women aged 15–44 here, nearest clinic in another state</span> "+ns.M(r.outgoing_women)+"<br><span class='k'>click to see its connections</span>");
  }).on("mouseleave",ns.hideTip);
dcG.on("click",function(){ select("DC"); });

/* legend, shown above the map so the symbols are understood before exploring: home state, clinic state, then the band scale */
var lg=d3.select("#catch-legend").html("");
lg.append("span").html(HOME_GLYPH+"<b>Home state</b> &middot; women live here");
lg.append("span").html(CLINIC_GLYPH+"<b>Clinic state</b> &middot; their nearest open clinic is here");
var ls=lg.append("span").append("svg").attr("width",236).attr("height",26)
  .attr("aria-label","Band width legend: width is proportional to women aged 15 to 44");
[[500000,"0.5M"],[2000000,"2M"],[4500000,"4.5M women"]].forEach(function(v,i){
  var x0=i*66, w=wpx(v[0]);
  ls.append("line").attr("x1",x0).attr("x2",x0+16).attr("y1",13).attr("y2",13)
    .attr("stroke","var(--path)").attr("stroke-width",w).attr("stroke-linecap","round");
  ls.append("path").attr("d","M"+(x0+24)+",13L"+(x0+14)+","+(13-Math.max(5,w*1.1))+"L"+(x0+14)+","+(13+Math.max(5,w*1.1))+"Z")
    .attr("fill","var(--path)");
  ls.append("text").attr("x",x0+28).attr("y",17).attr("font-size",12).attr("fill","var(--ink-2)").text(v[1]);
});
lg.append("span").text("Bands run from home state to clinic state; width \u221d women aged 15\u201344");

render();
};
